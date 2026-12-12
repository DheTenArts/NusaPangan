"""Regenerate offline dashboard analysis from build_data.py output (pandas, sklearn, statsmodels)."""
from commodities import CROPS

import json
from datetime import date
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler
from statsmodels.tsa.seasonal import STL
from statsmodels.tsa.statespace.sarimax import SARIMAX

DATA = Path(__file__).resolve().parent / "data"


def groups(panel, prices):
    ratios = panel.div(prices, axis=0)
    features = pd.DataFrame({"relative": ratios.mean(), "spread": ratios.std()})
    features = features.loc[ratios.count() >= 12]
    x = StandardScaler().fit_transform(features)
    scores, labels = [], {}
    for k in range(2, min(7, len(x))):
        model = KMeans(n_clusters=k, n_init=20, random_state=42).fit(x)
        scores.append(dict(k=k, inertia=round(model.inertia_, 2),
                           silhouette=round(silhouette_score(x, model.labels_), 4)))
        labels[k] = model.labels_
    k = max(scores, key=lambda score: score["silhouette"])["k"]
    result = []
    for label in range(k):
        members = features[labels[k] == label]
        result.append(dict(provinces=list(members.index), relative=round(members.relative.mean(), 3)))
    return dict(scores=scores, groups=sorted(result, key=lambda g: g["relative"]))


def forecast(values, steps):
    # Seasonal AR term plus first differencing; no model selection on the test set.
    model = SARIMAX(np.log(values), order=(0, 1, 0), seasonal_order=(1, 0, 0, 12))
    fit = model.fit(disp=False, maxiter=200)
    if not fit.mle_retvals["converged"]:
        raise ValueError("SARIMA fit did not converge")
    return np.exp(fit.forecast(steps))


def outlook(y, last_month, year):
    end = pd.Period(f"{year + 1}-12", freq="M")
    steps = end.ordinal - last_month.ordinal
    if steps <= 0:
        return dict(futureMonths=[], future=[])
    months = pd.period_range(last_month + 1, end, freq="M")
    keep = months.year >= year
    estimates = forecast(y, steps)
    return dict(futureMonths=months[keep].astype(str).tolist(), future=np.round(estimates[keep], 2).tolist())


def recent_prices(frame):
    """Aggregate the same retail products and province universe as the historical panel."""
    raw = pd.read_csv(DATA.parent / "wfp_food_prices_idn.csv").drop_duplicates()
    raw["month"] = raw.date.str[:7]
    raw["province"] = raw.admin1.str.strip().str.upper()
    raw["crop"] = raw.commodity.map(CROPS)
    mask = ((raw.month > frame.month.max()) & (raw.date <= date.today().isoformat())
            & raw.province.isin(frame.province) & raw.crop.notna()
            & (raw.unit == "KG") & (raw.currency == "IDR") & (raw.pricetype == "Retail")
            & (raw.market != "National Average") & (raw.price > 0))
    provincial = raw.loc[mask].groupby(["crop", "month", "province"]).price.median()
    return provincial.groupby(level=["crop", "month"]).median()


def analyze(frame, recent):
    panel = frame.pivot(index="month", columns="province", values="wfp_price").dropna(how="all")
    prices = panel.median(axis=1)
    months = pd.PeriodIndex(prices.index, freq="M")
    if not np.all(np.diff(months.asi8) == 1):
        raise ValueError("Discontinuous monthly series")
    y = prices.to_numpy()
    stl = STL(y, period=12, robust=True).fit()
    cv = panel.std(axis=1, ddof=0) / panel.mean(axis=1) * 100
    ratio = panel.max(axis=1) / panel.min(axis=1)
    train, test = y[:-12], y[-12:]
    predicted = forecast(train, len(test))
    baseline = train[-12:]
    def mape(p):
        return round(float(np.mean(abs(test-p)/test)*100), 2)
    def values(a):
        return np.round(np.asarray(a), 2).tolist()
    combined = pd.concat([prices, recent]).sort_index()
    combined.index = pd.PeriodIndex(combined.index, freq="M")
    monthly = combined.reindex(pd.period_range(months[0], combined.index[-1], freq="M"))
    return dict(outlookLast=str(combined.index[-1]), recentObserved=recent.round(2).to_dict(),
                months=list(panel.index), observed=values(y), coverage=panel.count(axis=1).tolist(),
                trend=values(stl.trend), seasonal=values(stl.seasonal), residual=values(stl.resid),
                cv=values(cv), ratio=values(ratio), volatility=round(float(np.std(np.diff(np.log(y)),ddof=1)*100),2),
                predicted=values(predicted), baseline=values(baseline), mape=mape(predicted), baselineMape=mape(baseline),
                **outlook(monthly.to_numpy(), combined.index[-1], date.today().year), **groups(panel,prices))


if __name__ == "__main__":
    frame = pd.read_csv(DATA/"monthly_comparison.csv")
    recent = recent_prices(frame)
    updates = {name: group.droplevel("crop") for name, group in recent.groupby(level="crop")}
    result = {name: analyze(rows, updates.get(name, pd.Series(dtype=float)))
              for name, rows in frame.groupby("commodity")}
    raw = json.dumps(result, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    (DATA/"analysis.json").write_text(raw, encoding="utf-8")
    (DATA/"analysis_data.js").write_text("const historicalAnalysis="+raw+";\n", encoding="utf-8")
