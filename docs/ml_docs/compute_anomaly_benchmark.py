import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor
from sklearn.svm import OneClassSVM
from sklearn.covariance import EllipticEnvelope
from sklearn.preprocessing import RobustScaler, MinMaxScaler
from sklearn.metrics import average_precision_score
from sklearn.model_selection import train_test_split

def run_anomaly_eval(X, y, label="Dataset"):
    print(f"\n==================== {label} (N={len(y)}, Positive Rate={y.mean():.4f}) ====================")
    
    # 1. Isolation Forest
    iso = IsolationForest(n_estimators=100, contamination=0.1, random_state=42)
    iso.fit(X)
    score_if = -iso.score_samples(X)  # Higher means more anomalous
    
    # 2. Median Distance
    median_vec = np.median(X, axis=0)
    score_median = np.linalg.norm(X - median_vec, axis=1)
    
    # 3. Max Z-Score
    mean_vec = np.mean(X, axis=0)
    std_vec = np.std(X, axis=0) + 1e-8
    score_zscore = np.max(np.abs((X - mean_vec) / std_vec), axis=1)
    
    # 4. Local Outlier Factor (novelty=False for fit_predict or novelty=True for score_samples)
    lof = LocalOutlierFactor(n_neighbors=20, contamination=0.1, novelty=True)
    lof.fit(X)
    score_lof = -lof.score_samples(X)
    
    # 5. One-Class SVM
    # Subsample if large for speed
    ocsvm = OneClassSVM(kernel='rbf', gamma='scale', nu=0.1)
    if len(X) > 3000:
        idx_sub = np.random.RandomState(42).choice(len(X), 3000, replace=False)
        ocsvm.fit(X[idx_sub])
    else:
        ocsvm.fit(X)
    score_ocsvm = -ocsvm.score_samples(X)
    
    # 6. Elliptic Envelope (Robust Covariance)
    try:
        ee = EllipticEnvelope(contamination=0.1, random_state=42, support_fraction=0.8)
        # Use PCA 5 components if high dimension to avoid singular covariance
        if X.shape[1] > 10:
            from sklearn.decomposition import PCA
            X_pca = PCA(n_components=5, random_state=42).fit_transform(X)
            ee.fit(X_pca)
            score_ee = -ee.score_samples(X_pca)
        else:
            ee.fit(X)
            score_ee = -ee.score_samples(X)
    except Exception as e:
        print("EE failed:", e)
        score_ee = score_median
        
    # 7. IF + LOF + OCSVM Ensemble (Min-Max scaled average)
    scaler = MinMaxScaler()
    norm_if = scaler.fit_transform(score_if.reshape(-1, 1)).ravel()
    norm_lof = scaler.fit_transform(score_lof.reshape(-1, 1)).ravel()
    norm_ocsvm = scaler.fit_transform(score_ocsvm.reshape(-1, 1)).ravel()
    score_ensemble = (norm_if + norm_lof + norm_ocsvm) / 3.0

    models = [
        ("Isolation Forest", score_if),
        ("Median Distance", score_median),
        ("Max Z-Score", score_zscore),
        ("IF + LOF + OCSVM Ensemble", score_ensemble),
        ("Elliptic Envelope", score_ee),
        ("Local Outlier Factor", score_lof),
        ("One-Class SVM", score_ocsvm),
    ]

    results = []
    for name, scores in models:
        ap = average_precision_score(y, scores)
        # Precision@8: top 8 highest scores
        top8_idx = np.argsort(-scores)[:8]
        p8 = y[top8_idx].mean()
        results.append((name, ap, p8, int(y[top8_idx].sum())))
        
    print(f"{'Model':<30} | {'Avg. Precision':<15} | {'Precision@8':<12} | {'Top-8 Positives'}")
    print("-" * 75)
    for name, ap, p8, count in results:
        print(f"{name:<30} | {ap:<15.3f} | {p8:<12.3f} | ({count}/8)")
        
    return results

# Load Cleaned Deduplicated Dataset (N=8,819)
df = pd.read_csv('docs/ml_docs/nasa_jm1.csv')
for col in df.columns:
    df[col] = pd.to_numeric(df[col], errors='coerce')
df = df.dropna()

# Remove duplicate feature rows
feat_cols = [c for c in df.columns if c != 'defects']
df_dedup = df.drop_duplicates(subset=feat_cols).copy()
y_dedup = (df_dedup['defects'] > 0).astype(int).values
X_raw = df_dedup[feat_cols].values

# Log1p and RobustScale
X_log = np.log1p(np.maximum(0, X_raw))
X_scaled = RobustScaler().fit_transform(X_log)

# Test split (N=1,764)
X_train, X_test, y_train, y_test = train_test_split(X_scaled, y_dedup, test_size=0.2, random_state=42, stratify=y_dedup)

res_test = run_anomaly_eval(X_test, y_test, label="Deduplicated Test Set (N=1,764)")
res_full = run_anomaly_eval(X_scaled, y_dedup, label="Deduplicated Full Dataset (N=8,819)")

# Also evaluate on raw full (N=10,880)
y_raw_full = (df['defects'] > 0).astype(int).values
X_raw_log = np.log1p(np.maximum(0, df[feat_cols].values))
X_raw_scaled = RobustScaler().fit_transform(X_raw_log)
res_raw_full = run_anomaly_eval(X_raw_scaled, y_raw_full, label="Raw Full Dataset (N=10,880)")
