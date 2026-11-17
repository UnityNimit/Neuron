import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor
from sklearn.svm import OneClassSVM
from sklearn.covariance import EllipticEnvelope
from sklearn.preprocessing import StandardScaler, RobustScaler, MinMaxScaler
from sklearn.metrics import average_precision_score

df = pd.read_csv('docs/ml_docs/nasa_jm1.csv')
for col in df.columns:
    df[col] = pd.to_numeric(df[col], errors='coerce')
df = df.dropna()

feat_cols = [c for c in df.columns if c != 'defects']
df_dedup = df.drop_duplicates(subset=feat_cols).copy()
y = (df_dedup['defects'] > 0).astype(int).values
X_raw = df_dedup[feat_cols].values

configs = [
    ("Raw (no log, no scale)", X_raw),
    ("StandardScaler(X_raw)", StandardScaler().fit_transform(X_raw)),
    ("RobustScaler(log1p(X_raw))", RobustScaler().fit_transform(np.log1p(np.maximum(0, X_raw)))),
    ("StandardScaler(log1p(X_raw))", StandardScaler().fit_transform(np.log1p(np.maximum(0, X_raw)))),
]

for label, X in configs:
    # Isolation forest
    iso = IsolationForest(n_estimators=100, random_state=42).fit(X)
    score_if = -iso.score_samples(X)
    ap_if = average_precision_score(y, score_if)
    p8_if = y[np.argsort(-score_if)[:8]].mean()
    
    # Median dist
    score_med = np.linalg.norm(X - np.median(X, axis=0), axis=1)
    ap_med = average_precision_score(y, score_med)
    p8_med = y[np.argsort(-score_med)[:8]].mean()
    
    print(f"{label} -> IF AP={ap_if:.3f}, P@8={p8_if:.3f} | Med AP={ap_med:.3f}, P@8={p8_med:.3f}")
