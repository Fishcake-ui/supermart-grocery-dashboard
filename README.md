# Supermart Grocery Sales Dashboard

> Part of the portfolio of **Abdulazeem Shaikh** · [Portfolio & CV](https://lscmdigital.org/about/) · [LSCM Digital](https://lscmdigital.org) · [All projects](https://github.com/Fishcake-ui)

**Stack:** HTML, CSS, JavaScript, D3 v7 · Python (pandas, NumPy, SciPy)  
**Methods:** growth and seasonality analysis, equivalence testing (TOST), Kruskal-Wallis, HHI concentration, Lorenz curve and Gini

An interactive dashboard for Supermart's grocery sales data (9,994 orders, Tamil Nadu, 2015 to 2018). It answers the four management questions in the project brief, on sales, products, profit and discount, and geography, and backs each answer with statistical tests rather than charts alone.

## Key findings

- **Growth:** sales compound at 18.7% a year (2015 to 2018) with a significant upward monthly trend.
- **Seasonality:** September, November and December run at about 1.7 times an average month; January and February at under half.
- **Discount does not move profit:** Pearson r = 0.000, and an equivalence test (TOST, |r| < 0.1) confirms the effect is practically zero. Sales explain profit (R² = 0.37).
- **Even spread:** category HHI 1,430 and city Gini 0.037. Margin differences by category, city and region are not statistically significant (Kruskal-Wallis).

## Dashboard sections

| Section | Business question | Analysis |
|---|---|---|
| 1. Overall performance | How is the grocery business performing? | KPIs, sales by year with growth, monthly trend line, seasonality index, category share with HHI, region sales |
| 2. Products | Which products and categories drive sales and profit? | Sub-category sales, portfolio matrix (Stars, Volume traps, Margin gems, Watch list), high-sales-low-profit table |
| 3. Profit and discount | How are discount and profit related? | Profit by category and region, discount vs margin heat map, discount bands, statistical evidence |
| 4. Geography | Which locations contribute most? | City sales, city matrix, Lorenz curve with Gini, high-sales-low-profit cities |

Year, Category and Region filters update every chart. Statistical tests use the full sample.

## Data notes

- **Dates:** the file mixes `M/D/YYYY` with ambiguous `NN-NN-YYYY` dates. Read month-first, the ambiguous dates match the month pattern of the unambiguous ones more than twice as closely (L1 distance 0.144 vs 0.308), so all dates are read month-first. The cleaned file adds an `Order_Date_ISO` column.
- **One state:** all orders are in Tamil Nadu, so geography is compared by city.
- **Region:** every city appears under several regions and "North" has one order, so region is treated as a sales-territory label.
- **No product names:** sub-category is used as the product level.
- This appears to be a practice dataset (sales always ₹500 to ₹2,500, no loss-making orders).

## Repository layout

```
index.html        the dashboard
pp.css            styles
pp-core.js        formatting helpers and all calculations
pp-draw.js        charts and tables (D3 v7)
dash-shim.js      small runtime that loads the data and redraws on filter changes
data/             original CSV and the cleaned CSV the page reads
outputs/          stats.json produced by the analysis script
analysis/stats.py Python script: date cleaning and all statistical tests
Project_Brief.pdf the original project brief
```

## Run it

```bash
python -m http.server 8000
# open http://localhost:8000
```

Or publish with **GitHub Pages**: Settings, Pages, Deploy from branch, `main`, `/ (root)`.

To regenerate the statistics:

```bash
pip install pandas numpy scipy
python analysis/stats.py "data/Supermart_Grocery_Sales_Retail_Analytics_Dataset.csv" outputs
mv outputs/supermart_clean.csv data/
```

## About the author

**Abdulazeem Shaikh**, Logistics Systems Developer and Student Researcher. BBA Logistics and Supply Chain Management, Symbiosis Skills and Professional University, Pune (2025 to 2028). Founder of [LSCM Digital](https://lscmdigital.org). Lean Six Sigma Master Black Belt.

- Portfolio and CV: [lscmdigital.org/about](https://lscmdigital.org/about/)
- LinkedIn: [abdulazeem-shaikh](https://www.linkedin.com/in/abdulazeem-shaikh)
- Email: abdulazeem.shaikh@lscmdigital.org

Built in December 2026 for a Sapphire IQ Business Analytics internship project brief.
