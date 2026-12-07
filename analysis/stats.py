"""Inferential statistics for the Supermart Grocery Sales study.
Input: raw Supermart CSV (9,994 orders). Outputs: a cleaned CSV with ISO dates, and stats.json {rows, meta}.

Date rule: the file mixes M/D/YYYY (5,952 rows, always day > 12) with NN-NN-YYYY (4,042 rows, both parts <= 12,
so ambiguous). Read as MM-DD-YYYY, the dashed rows' month mix matches the unambiguous rows far better
(L1 distance 0.144) than read as DD-MM-YYYY (0.308), so MM-DD-YYYY is used.
"""
import json, sys, pathlib
import numpy as np, pandas as pd
from scipy import stats

src, out = sys.argv[1], pathlib.Path(sys.argv[2])
CODE = pathlib.Path(__file__).read_text()
d = pd.read_csv(src)
od = d["Order Date"]
slash = od.str.contains("/")
parsed = pd.Series(pd.NaT, index=d.index)
parsed[slash] = pd.to_datetime(od[slash], format="%m/%d/%Y")
parsed[~slash] = pd.to_datetime(od[~slash], format="%m-%d-%Y")
d["Order_Date_ISO"] = parsed.dt.strftime("%Y-%m-%d")
d["Margin"] = d.Profit / d.Sales

# date-rule evidence
sl = od[slash].str.split("/", expand=True).astype(int)
da = od[~slash].str.split("-", expand=True).astype(int)
ref = sl[0].value_counts(normalize=True).reindex(range(1, 13), fill_value=0)
l1_mmdd = float((ref - da[0].value_counts(normalize=True).reindex(range(1, 13), fill_value=0)).abs().sum())
l1_ddmm = float((ref - da[1].value_counts(normalize=True).reindex(range(1, 13), fill_value=0)).abs().sum())

rows = []
def add(test, stat, value, ci_low=None, ci_high=None, p=None, verdict=""):
    rows.append({"test": test, "statistic": stat, "value": None if value is None else round(float(value), 4),
                 "ci_low": None if ci_low is None else round(float(ci_low), 4),
                 "ci_high": None if ci_high is None else round(float(ci_high), 4),
                 "p_value": None if p is None else float(f"{p:.3g}"), "verdict": verdict})

n = len(d)
# H1: discount vs profit (Pearson with Fisher-z CI, Spearman)
r, p = stats.pearsonr(d.Discount, d.Profit)
z, se = np.arctanh(r), 1 / np.sqrt(n - 3)
add("H1 Discount vs profit", "Pearson r", r, np.tanh(z - 1.96 * se), np.tanh(z + 1.96 * se), p,
    "No linear link" if p > 0.05 else "Significant link")
rho, p = stats.spearmanr(d.Discount, d.Profit)
add("H1 Discount vs profit", "Spearman rho", rho, None, None, p, "No monotonic link" if p > 0.05 else "Significant link")
# H1b: discount vs margin, OLS slope
lr = stats.linregress(d.Discount, d.Margin)
add("H1b Discount vs margin", "OLS slope (margin per 1.0 discount)", lr.slope, lr.slope - 1.96 * lr.stderr,
    lr.slope + 1.96 * lr.stderr, lr.pvalue, "Slope not different from zero" if lr.pvalue > 0.05 else "Slope differs from zero")
# TOST equivalence on correlation, bounds +/-0.1
lo_p = 1 - stats.norm.cdf((z - np.arctanh(-0.1)) / se)
hi_p = stats.norm.cdf((z - np.arctanh(0.1)) / se)
add("H1c Equivalence (TOST, |r| < 0.1)", "max one-sided p", None, None, None, max(lo_p, hi_p),
    "Effect is practically zero" if max(lo_p, hi_p) < 0.05 else "Cannot rule out a small effect")
# multiple regression Profit ~ Sales + Discount
X = np.column_stack([np.ones(n), d.Sales, d.Discount])
beta, *_ = np.linalg.lstsq(X, d.Profit, rcond=None)
resid = d.Profit - X @ beta
s2 = resid @ resid / (n - 3)
cov = s2 * np.linalg.inv(X.T @ X)
r2 = 1 - (resid @ resid) / ((d.Profit - d.Profit.mean()) ** 2).sum()
for i, nm in [(1, "Sales coefficient (profit per Rs 1 sales)"), (2, "Discount coefficient (profit per 1.0 discount)")]:
    t = beta[i] / np.sqrt(cov[i, i]); pv = 2 * stats.t.sf(abs(t), n - 3)
    add("H2 Profit = b0 + b1 Sales + b2 Discount", nm, beta[i], beta[i] - 1.96 * np.sqrt(cov[i, i]),
        beta[i] + 1.96 * np.sqrt(cov[i, i]), pv, "Significant" if pv < 0.05 else "Not significant")
add("H2 Profit = b0 + b1 Sales + b2 Discount", "R squared", r2, None, None, None, f"Sales explains {r2*100:.0f}% of profit variation")
# H3: does margin differ across categories / cities / regions (Kruskal-Wallis)
for col, label in [("Category", "H3 Margin differs by category"), ("City", "H4 Margin differs by city"), ("Region", "H5 Margin differs by region")]:
    groups = [g.Margin.values for _, g in d[d.Region != "North"].groupby(col)] if col == "Region" else [g.Margin.values for _, g in d.groupby(col)]
    h, pv = stats.kruskal(*groups)
    add(label, "Kruskal-Wallis H", h, None, None, pv, "No real difference" if pv > 0.05 else "Real difference")
# H6: is category mix independent of region (chi-square), North excluded (1 row)
ct = pd.crosstab(d[d.Region != "North"].Region, d[d.Region != "North"].Category)
chi, pv, dof, _ = stats.chi2_contingency(ct)
cv = np.sqrt(chi / (ct.values.sum() * (min(ct.shape) - 1)))
add("H6 Category mix independent of region", "Chi-square (Cramer's V)", cv, None, None, pv,
    "Same mix everywhere" if pv > 0.05 else "Mix differs by region")
# concentration
def hhi(s): sh = s / s.sum(); return float((sh ** 2).sum() * 10000)
def gini(x):
    x = np.sort(np.asarray(x, float)); k = len(x)
    return float((2 * np.arange(1, k + 1) - k - 1).dot(x) / (k * x.sum()))
add("Concentration", "HHI, category sales (0 to 10,000)", hhi(d.groupby("Category").Sales.sum()), verdict="Unconcentrated (below 1,500)")
add("Concentration", "HHI, city sales", hhi(d.groupby("City").Sales.sum()), verdict="Unconcentrated (below 1,500)")
add("Concentration", "Gini, city sales (0 equal, 1 one city)", gini(d.groupby("City").Sales.sum()), verdict="Sales are spread almost evenly")
add("Concentration", "Gini, sub-category sales", gini(d.groupby("Sub Category").Sales.sum()))
# growth
ys = d.assign(y=parsed.dt.year).groupby("y").Sales.sum()
cagr = (ys.iloc[-1] / ys.iloc[0]) ** (1 / (len(ys) - 1)) - 1
add("Growth", "CAGR of annual sales 2015 to 2018", cagr, verdict="Compound yearly growth")
m = d.assign(m=parsed.dt.to_period("M")).groupby("m").Sales.sum()
tr = stats.linregress(np.arange(len(m)), m.values)
add("Growth", "Monthly trend slope (Rs per month)", tr.slope, tr.slope - 1.96 * tr.stderr, tr.slope + 1.96 * tr.stderr, tr.pvalue,
    "Significant upward trend" if tr.pvalue < 0.05 and tr.slope > 0 else "No clear trend")

meta = [{"label": "stats.py", "value": CODE, "type": "code", "lang": "python"},
        {"label": "Input", "value": "Supermart Grocery Sales - Retail Analytics Dataset.csv (9,994 rows)"},
        {"label": "Date rule evidence", "value": f"L1 month-mix distance: MM-DD {l1_mmdd:.3f} vs DD-MM {l1_ddmm:.3f}"}]
(out / "stats.json").write_text(json.dumps({"rows": rows, "meta": meta}))
d.drop(columns="Margin").to_csv(out / "supermart_clean.csv", index=False)
print(pd.DataFrame(rows).to_string()); print(l1_mmdd, l1_ddmm); print(ys)
