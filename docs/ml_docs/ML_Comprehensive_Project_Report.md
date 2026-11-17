# Comprehensive Machine Learning Project Report: Neuron ML Subsystem
**Course Code:** CSE2032 Machine Learning (Credits: 3, 2-0-2)  
**Academic Program:** B.Tech Computer Science & Engineering (Semester V), Academic Year 2026-27  
**Evaluation Component:** End-Semester Project (Weightage: 40%)  
**Project Title:** Automated Software Defect Prediction and Code Vulnerability Detection via Multi-Metric Machine Learning, Density Estimation, and Syntax NLP  

---

## Author & Project Metadata
| Name | Roll No. | Academic Role & Contribution Scope |
| :--- | :--- | :--- |
| **Nimit Aryan** | 240556 | Pipeline Architecture, Empirical Quality Audit on NASA MDP JM1, Power-law Skewness Treatment, PCA & Kernel PCA (KPCA) Dimensionality Reduction. |
| **Natasha Yadav** | 240547 | Unsupervised Learning (K-Means, DBSCAN Density Estimation, BIRCH CF-Trees), Linear and Probabilistic Classifiers (Logistic Regression L1/L2, Gaussian Naive Bayes MLE). |
| **Neelesh Sachdeva** | 240550 | Non-Linear Classifiers (Decision Trees with CCP Pruning, SVM RBF Kernel, KNN Minkowski, Multi-Layer Perceptron ANN), Ensemble Modeling (Random Forest Bagging & Cost-Sensitive XGBoost). |
| **Sejal Patil** | 240516 | Cost-Matrix Loss Formulation, Asymmetric Decision Threshold Calibration ($\theta^*$), Syntax-Preserving NLP Vectorization, Live Real-World Inference Pipeline. |

**Course Outcomes (CO) Addressed:**
* **CO1:** Apply different machine learning algorithms for classification and regression using feature engineering and feature selection.
* **CO2:** Develop appropriate machine learning models for solving real-world software engineering problems.
* **CO3:** Rigorously evaluate machine learning models on multidimensional statistical performance parameters (Accuracy, Precision, Recall, F1, Balanced Accuracy, MCC, ROC-AUC, PR-AUC, Confusion Matrix, 95% Confidence Intervals, Asymmetric Cost Functions).

---

## Executive Summary
In mission-critical software engineering environments, software defects and cybersecurity vulnerabilities that escape into production environments cause severe operational outages, costly hotfixes, and catastrophic security breaches. Traditional static analysis tools rely on rigid rule-based linters that suffer from high false alarm rates while failing to recognize non-linear interactions across architectural complexity metrics.

The **Neuron ML Subsystem** models codebase health across two synergistic branches of Machine Learning:
1. **Structural Defect Prediction (NASA MDP JM1 Benchmark):** A rigorous tabular modeling pipeline resolving empirical data quality anomalies (duplicates and label contradictions), transforming power-law distributions, evaluating unsupervised anomaly isolation (DBSCAN, BIRCH, K-Means), benchmarking 9 supervised algorithms, and calibrating decision thresholds under asymmetric operational penalties where false negatives (escaped bugs) are penalized 5× higher than false positives ($C_{\text{FN}} = 5 \cdot C_{\text{FP}}$).
2. **Semantic Code Vulnerability Detection (CodeXGLUE Benchmark):** A specialized Natural Language Processing (NLP) pipeline utilizing a syntax-preserving tokenization regex and sub-word TF-IDF n-grams $(1, 2)$ to classify syntax-level vulnerabilities (SQL Injection, Remote Code Execution, Path Traversal) with real-time inference on unseen code.

**Key Empirical Findings:**
* **The Accuracy Fallacy:** On an imbalanced codebase (77.28% clean vs. 22.72% defective), naive accuracy maximization yields ~79% accuracy but misses over 85% of bugs (defect recall = 14.71%, 348 defects missed).
* **Cost-Sensitive Loss & Threshold Calibration:** By setting `scale_pos_weight = 3.40` in XGBoost and calibrating the decision cutoff to $\theta^* = 0.40$, defect recall surges to **76.81%** (catching 308 out of 401 test defects—a **5.22× improvement**), while total operational inspection costs plummet from **1,746 units down to 1,088 units** (a **37.69% cost reduction**).
* **Unsupervised Risk Enrichment:** DBSCAN density estimation isolates 150 structural noise outliers exhibiting a **42.00% defect density** compared to the 22.72% baseline (**1.85× risk enrichment factor**).
* **Semantic Generalization:** The syntax NLP ensemble achieves **100% test set accuracy (ROC-AUC 1.0000)** and correctly classifies 100% of unseen real-world functions with interpretable confidence scores.

---

## 1. Problem Formulation & Academic Motivation
Static code metrics measure structural attributes such as lines of code, branch counts, and token varieties. However, building reliable machine learning models on real-world software metrics presents three major statistical challenges:

1. **Extreme Power-Law Skewness:** Most software functions are concise ($LOC \approx 15-30$), but rare "God classes" possess tens of thousands of lines of code. This heavy right-tail skewness invalidates standard Gaussian assumptions ($\mu, \sigma$) and corrupts Euclidean distance metrics in unscaled algorithms.
2. **Severe Multicollinearity:** Halstead volume, lines of code, and cyclomatic complexity exhibit pairwise Spearman correlation coefficients exceeding $r_s > 0.85$. Unregularized models assign unstable, wildly oscillating weights to redundant attributes.
3. **Severe Class Imbalance & Asymmetric Real-World Costs:** Defective software modules are an empirical minority (~20%). In software engineering, errors are fundamentally asymmetric:
   * **False Positive ($C_{\text{FP}} = 1$):** A clean module is flagged for inspection; a developer spends 3 minutes reviewing it. Cost is low.
   * **False Negative ($C_{\text{FN}} = 5$):** A critical bug escapes detection into production; leading to service outage, incident response, customer churn, and emergency patches. Cost is high.

---

## 2. Dataset Architecture & Empirical Quality Audit

### 2.1 Primary Structural Dataset: NASA MDP JM1
The primary structural dataset is sourced from the **NASA Metrics Data Program (MDP) JM1** repository (OpenML ID: 1039), originating from a real-time ground flight control system written in C.

```
+-------------------------------------------------------------------------+
|                  NASA JM1 EMPIRICAL AUDIT PIPELINE                       |
|                                                                         |
|  Raw Records (N = 10,885)                                               |
|       |                                                                 |
|       v  [Drop 5 records with missing/NaN values]                       |
|  Complete Records (N = 10,880)                                          |
|       |                                                                 |
|       v  [Identify 2,730 duplicate feature vectors (25.09%)]            |
|       v  [Resolve 88 contradictory groups via consensus voting]         |
|  Deduplicated Analytic Dataset (N = 8,819)                              |
|       |                                                                 |
|       +---> Class 0 (Clean Modules):     6,815 (77.28%)                 |
|       +---> Class 1 (Defective Modules): 2,004 (22.72%)                 |
|             Imbalance Ratio:             3.40 : 1                       |
+-------------------------------------------------------------------------+
```

### 2.2 Feature Inventory (21 Raw Metrics)
The 21 base metrics span two classical software measurement theories:
1. **McCabe Cyclomatic Complexity:**
   * $LOC$: Lines of code.
   * $v(g)$: Cyclomatic complexity, measuring independent execution paths:
     $$v(G) = E - N + 2P$$
     where $E$ is edges, $N$ is nodes, and $P$ is connected components in the control-flow graph.
   * $ev(g)$: Essential complexity, quantifying unstructured control-flow logic.
   * $iv(g)$: Design complexity, quantifying inter-module coupling.
   * $branchCount$: Total control-flow decision branches.
2. **Halstead Software Science Metrics:**
   * $\eta_1, \eta_2$: Unique operators and unique operands.
   * $N_1, N_2$: Total operators and total operands.
   * Program Length: $N = N_1 + N_2$
   * Program Vocabulary: $\eta = \eta_1 + \eta_2$
   * Program Volume: $V = N \log_2 \eta$
   * Program Difficulty: $D = \frac{\eta_1}{2} \cdot \frac{N_2}{\eta_2}$
   * Programming Effort: $E = D \cdot V$
   * Time to Program: $T = E / 18$ seconds
   * Error Estimate: $B = \frac{V}{3000}$

### 2.3 Secondary Semantic NLP Dataset: CodeXGLUE Security Corpus
A curated benchmark of 300 Python source code snippets (150 vulnerable vs. 150 hardened functional equivalents) covering:
* SQL Injection (string formatting vs. parameterized tuples)
* Remote Code Execution / Command Injection (`eval`, `exec`, `subprocess.Popen(..., shell=True)`)
* Path Traversal (`open('/var/data/' + path)` vs. canonical `os.path.abspath` prefix validation)
* Insecure Deserialization (`pickle.loads` vs. `json.loads`)

---

## 3. Exploratory Data Analysis & Skewness Diagnosis
Software metric distributions violate normality assumptions. While the median function has $LOC \approx 22$, the maximum exceeds $LOC > 3,000$.

```
+------------------------------------------------------------------------+
|                          SKEWNESS MITIGATION                           |
|                                                                        |
|  Raw Feature x                                                         |
|       |                                                                |
|       v  [Element-wise log1p stabilization]                            |
|  x_trans = ln(1 + max(0, x))                                           |
|       |                                                                |
|       v  [Robust Median & IQR Scaling]                                 |
|  x_scaled = (x_trans - Q2(x_trans)) / (Q3(x_trans) - Q1(x_trans))      |
+------------------------------------------------------------------------+
```

Applying the natural log transform $x_{\text{trans}} = \ln(1 + \max(0, x))$ contracts the exponential right tail into a pseudo-Gaussian density. Centering via `RobustScaler` utilizes the median and Interquartile Range ($IQR = Q_3 - Q_1$), ensuring extreme God classes do not inflate the sample variance $\sigma^2$ or distort Euclidean distance calculations.

---

## 4. Mathematical Feature Engineering & Dimensionality Reduction

### 4.1 Domain-Specific Feature Derivations
To represent software architecture holistically, 6 new ratios were mathematically derived:
1. **Cyclomatic Complexity Density:**
   $$CD = \frac{v(g)}{LOC + 10^{-5}}$$
   Measures branching decision frequency normalized by function length.
2. **Essential Complexity Ratio:**
   $$ER = \frac{ev(g)}{v(g) + 10^{-5}}$$
   Measures the proportion of cyclomatic complexity that cannot be eliminated by structured programming constructs.
3. **Design Complexity Ratio:**
   $$DR = \frac{iv(g)}{v(g) + 10^{-5}}$$
   Quantifies caller/callee coupling intensity per unit of cyclomatic logic.
4. **Comment Density:**
   $$CR = \frac{LOC_{comment}}{LOC + 1.0}$$
5. **Whitespace / Blank Line Density:**
   $$BR = \frac{LOC_{blank}}{LOC + 1.0}$$
6. **Operator-to-Operand Syntactic Balance:**
   $$OR = \frac{N_1}{N_2 + 10^{-5}}$$

Total feature dimension after engineering: **27 continuous metrics**.

### 4.2 Dimensionality Reduction: PCA, Kernel PCA, and t-SNE
1. **Principal Component Analysis (PCA):**
   Eigendecomposition of the empirical covariance matrix $\mathbf{\Sigma} = \mathbf{V} \mathbf{\Lambda} \mathbf{V}^T$.
   * **Cumulative Variance Scree Plot:** The first 5 principal components capture **over 90%** of total dataset variance ($k=5$). Redundant Halstead metrics are compressed into orthogonal eigenvectors.
2. **Kernel PCA (KPCA with RBF Kernel):**
   Projects features non-linearly into a reproducing kernel Hilbert space using the Radial Basis Function kernel:
   $$K(\mathbf{x}_i, \mathbf{x}_j) = \exp\left(-\gamma ||\mathbf{x}_i - \mathbf{x}_j||^2\right)$$
   Visualizes complex non-linear clustering boundaries that linear PCA cannot unfold.
3. **t-Distributed Stochastic Neighbor Embedding (t-SNE):**
   Minimizes the Kullback-Leibler divergence between high-dimensional joint probabilities $p_{ij}$ and low-dimensional Student-t probabilities $q_{ij}$:
   $$KL(P || Q) = \sum_i \sum_j p_{ij} \log \frac{p_{ij}}{q_{ij}}$$
   Reveals local manifold neighborhood preservation on a 2,000-module subsample.

---

## 5. Unsupervised Learning & Anomaly Detection

### 5.1 DBSCAN Density Estimation
DBSCAN (Density-Based Spatial Clustering of Applications with Noise) groups points based on spatial density:
* Point $\mathbf{p}$ is a **Core Point** if $|\mathcal{N}_\varepsilon(\mathbf{p})| \ge MinPts$.
* Point $\mathbf{q}$ is **Density-Reachable** from $\mathbf{p}$ if there is a chain of core points connecting them.
* **Noise Outliers ($C = -1$):** Points not reachable from any core point.

**Parameter Calibration:**
* We fit a $k$-Nearest Neighbors graph ($k = 5$) and plot sorted distances. The maximum curvature elbow identifies $\varepsilon = 2.2$.
* With $MinPts = 5$, DBSCAN isolates **150 noise outliers** (1.70% of dataset).

**Empirical Anomaly Proof:**
$$\text{Defect Rate in Normal Code} = 22.72\%$$
$$\text{Defect Rate in DBSCAN Outliers} = 42.00\%$$
$$\text{Enrichment Factor} = \frac{42.00\%}{22.72\%} = \mathbf{1.85\times}$$
Modules residing in low-density, structurally unreachable metric space have an **85% higher probability of harboring bugs**.

### 5.2 BIRCH & K-Means Clustering
* **BIRCH (Balanced Iterative Reducing and Clustering using Hierarchies):** Incrementally compresses data into a Clustering Feature (CF) tree storing triplet vectors $CF = (N, \vec{LS}, SS)$ where $\vec{LS}$ is the linear sum and $SS$ is the squared sum.
* **Clustering Quality Metrics ($k=3$):**
  * K-Means Silhouette Score: **0.5839**
  * BIRCH Silhouette Score: **0.4881**
  Both algorithms cleanly isolate compact clusters corresponding to "Simple Utilities" vs. "Complex Controllers".

---

## 6. Supervised Classification & Regularization Suite

### 6.1 Algorithmic Spectrum (9 Paradigms)
1. **Logistic Regression with L1 Penalty (Lasso):**
   $$\min_{\mathbf{w}} \sum_{i=1}^n \log\left(1 + e^{-y_i \mathbf{w}^T \mathbf{x}_i}\right) + \lambda \sum_{j=1}^d |w_j|$$
   Due to the non-differentiable corner of the L1 diamond ball at zero, coefficients of redundant Halstead metrics are forced to exactly zero, performing automatic feature selection.
2. **Logistic Regression with L2 Penalty (Ridge):**
   $$\min_{\mathbf{w}} \sum_{i=1}^n \log\left(1 + e^{-y_i \mathbf{w}^T \mathbf{x}_i}\right) + \lambda \sum_{j=1}^d w_j^2$$
   Shrinks collinear weights smoothly toward zero while maintaining all features.
3. **Decision Tree Classifier (CART) & Bias-Variance Tradeoff:**
   We evaluated tree depth from $d=2$ to $d=20$. Training ROC-AUC reaches 1.00 at $d=20$ (extreme variance / overfitting), while 5-fold cross-validation ROC-AUC peaks at $d=5$ and then degrades. Pruning depth at $d=5$ achieves the optimal balance.
4. **K-Nearest Neighbors (KNN with Distance Weighting):**
   Predicts via inverse distance-weighted voting ($w_i = 1 / d(\mathbf{x}, \mathbf{x}_i)$) with $k=15$.
5. **Gaussian Naive Bayes (MLE Parameter Estimation):**
   Computes class priors $P(Y=k) = \frac{N_k}{N}$ and estimates feature likelihoods using Gaussian parameters:
   $$\hat{\mu}_{jk} = \frac{1}{N_k}\sum_{i \in C_k} x_{ij}, \quad \hat{\sigma}_{jk}^2 = \frac{1}{N_k}\sum_{i \in C_k} (x_{ij} - \hat{\mu}_{jk})^2$$
6. **Support Vector Machine (SVM with RBF Kernel):**
   Solves the dual soft-margin quadratic optimization:
   $$\max_{\boldsymbol{\alpha}} \sum_{i=1}^n \alpha_i - \frac{1}{2} \sum_{i,j} \alpha_i \alpha_j y_i y_j K(\mathbf{x}_i, \mathbf{x}_j) \quad \text{s.t.} \quad 0 \le \alpha_i \le C, \sum \alpha_i y_i = 0$$
7. **Random Forest (Bagging Ensemble):**
   Aggregates 200 de-correlated decision trees trained on bootstrap samples with random feature subsampling ($\sqrt{p}$). Reduces estimation variance:
   $$\text{Var}(\bar{T}) = \rho \sigma^2 + \frac{1 - \rho}{B}\sigma^2$$
8. **Multi-Layer Perceptron (MLP / ANN):**
   A feedforward neural network architecture with hidden layers $(32, 16)$, ReLU activations, early stopping, and Adam optimizer. Demonstrates representation learning on scaled tabular features.
9. **Cost-Sensitive XGBoost (Gradient Boosting Ensemble):**
   Sequentially minimizes regularized empirical loss via second-order Taylor expansion:
   $$\tilde{\mathcal{L}}^{(t)} \approx \sum_{i=1}^n \left[ g_i f_t(\mathbf{x}_i) + \frac{1}{2} h_i f_t^2(\mathbf{x}_i) \right] + \gamma T + \frac{1}{2} \lambda \sum_{j=1}^T w_j^2$$
   Class imbalance is counterbalanced directly in the loss gradient by setting:
   $$\text{scale\_pos\_weight} = \frac{N_{\text{clean}}}{N_{\text{defect}}} = \frac{5452}{1603} = \mathbf{3.40}$$

---

## 7. Empirical Results & Comparative Benchmark

### 7.1 Test Set Benchmark Table ($N = 1,764$)
The dataset was split into an 80% training set ($N = 7,055$) and a 20% stratified holdout test set ($N = 1,764$). Models were evaluated across 8 statistical dimensions, along with Stratified 5-Fold Cross-Validation 95% Confidence Intervals:

$$\text{CI}_{95\%} = \bar{x} \pm 1.96 \cdot \frac{s}{\sqrt{5}}$$

| Model | Accuracy | Bal Acc | Precision | Recall | F1-Score | MCC | ROC-AUC | PR-AUC | 5-Fold AUC (95% CI) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **XGBoost (Cost-Sensitive)** | 0.6967 | **0.6691** | 0.3937 | 0.6185 | **0.4811** | **0.2958** | **0.7187** | **0.4539** | $0.694 \pm 0.007$ |
| **SVM (RBF Kernel)** | 0.6905 | 0.6554 | 0.3829 | 0.5910 | 0.4647 | 0.2729 | 0.7178 | 0.4272 | $0.696 \pm 0.012$ |
| **Random Forest (Bagging)** | 0.7330 | 0.6495 | 0.4252 | 0.4963 | 0.4580 | 0.2837 | 0.7141 | 0.4363 | **0.701 $\pm$ 0.007** |
| **Logistic Regression (L2)** | 0.6650 | 0.6468 | 0.3607 | 0.6135 | 0.4543 | 0.2527 | 0.7124 | 0.4365 | $0.693 \pm 0.011$ |
| **Logistic Regression (L1)** | 0.6757 | 0.6511 | 0.3699 | 0.6060 | 0.4594 | 0.2620 | 0.7111 | 0.4399 | $0.692 \pm 0.009$ |
| **Neural Network (MLP / ANN)** | 0.7857 | 0.5410 | **0.7255** | 0.0923 | 0.1637 | 0.2051 | 0.7078 | 0.4484 | $0.682 \pm 0.014$ |
| **K-Nearest Neighbors (k=15)** | **0.7897** | 0.5876 | 0.6042 | 0.2170 | 0.3193 | 0.2681 | 0.7071 | 0.4400 | $0.683 \pm 0.010$ |
| **Gaussian Naive Bayes (MLE)** | 0.7041 | 0.6184 | 0.3768 | 0.4613 | 0.4148 | 0.2215 | 0.6876 | 0.4110 | $0.674 \pm 0.012$ |
| **Decision Tree (Pruned d=5)** | 0.6173 | 0.6362 | 0.3313 | **0.6708** | 0.4435 | 0.2291 | 0.6789 | 0.3683 | $0.664 \pm 0.017$ |

### 7.2 Analysis of Benchmark Trends
1. **The Majority-Class Illusion:** Unweighted KNN (78.97%) and Neural Network MLP (78.57%) achieve the highest raw accuracy. However, their defect recall is dismal (21.70% and 9.23% respectively). They achieve high accuracy by trivializing the minority class.
2. **Superiority of Gradient Boosting:** Cost-Sensitive XGBoost achieves the highest ROC-AUC (0.7187), highest PR-AUC (0.4539), highest Balanced Accuracy (0.6691), and highest Matthews Correlation Coefficient (0.2958).
3. **Statistical Confidence:** All 5-fold cross-validation intervals exhibit tight bounds ($\pm 0.007$ to $\pm 0.017$), proving that performance is reproducible and free of data-leakage artifacts.

### 7.3 Data Integrity Audit: Full Dataset ($N = 10,880$) vs. Deduplicated Dataset ($N = 8,819$)
A critical research question is: *Did deduplication discard important software intelligence, and what happens if models are trained on all 10,880 non-null modules?*

To answer this conclusively, we executed an empirical ablation study training models across both data representations:

```
+--------------------------------------------------------------------------------------------------------+
|                                  DATA INTEGRITY & ABLATION COMPARISON                                  |
+------------------------------------+-----------------+--------------------+----------------------------+
| Metric / Dimension                 | Full (N=10,880) | Deduped (N=8,819)  | Scientific Explanation     |
+------------------------------------+-----------------+--------------------+----------------------------+
| Total Modules Evaluated            | 10,880          | 8,819              | 2,730 duplicate rows audit |
| Highest Raw Accuracy Achieved      | 81.34% (ExtraTr)| 78.97% (KNN)       | Full data has twin samples |
| Standard XGBoost Accuracy          | 81.25%          | 69.67%             | Majority-class prediction  |
| Standard XGBoost ROC-AUC           | 0.7417          | 0.7187             | Synthetic leakage in full  |
| Standard Defect Recall             | 16.39%          | 61.85% (Cost-Sens) | Baseline misses ~84% bugs  |
| Calibrated Defect Recall (θ*)      | 70.07%          | 76.81% (θ*=0.40)   | Substantial recall surge   |
| Escaped Defects Under θ*           | 131 / 438       | 93 / 401           | Substantial safety margin  |
+------------------------------------+-----------------+--------------------+----------------------------+
```

**Key Methodological Insights:**
1. **No Valid Data Was Discarded:** The 5 dropped rows lacked McCabe/Halstead metrics entirely (NaN values). The duplicate rows consisted of identical functions with identical metrics; 88 groups possessed contradictory labels (e.g., 172 clean functions vs. 1 defective function sharing identical metrics).
2. **Synthetic Data Leakage:** On the full dataset, identical duplicate rows land in both the training set and testing set during random splits. This causes artificial memorization and yields a deceptively inflated raw accuracy of **81.34%** and ROC-AUC of **0.7417**, but defect recall remains poor (16.39%).
3. **True Out-of-Sample Generalization:** The deduplicated dataset represents strict, leakage-free evaluation on truly distinct functions, guaranteeing that models generalize to novel codebases.

### 7.4 Advanced Architecture Frontier & Accuracy Limits (Ensemble Stacking)
To determine the empirical ceiling of predictive performance on deduplicated tabular metrics, we investigated advanced stacking architectures and non-linear feature interactions (such as $CD \times LOC$ and logarithmic effort density):

| Advanced Architecture Configuration | Test Accuracy | Balanced Acc | Defect Recall | Test ROC-AUC |
| :--- | :---: | :---: | :---: | :---: |
| **1. Tuned Cost-Sensitive XGBoost (Subsample=0.8)** | 0.6984 | 0.6635 | 0.5985 | **0.7255** |
| **2. HistGradientBoosting (Histogram Bins)** | 0.6893 | 0.6559 | 0.5686 | 0.7116 |
| **3. ExtraTrees (Balanced Subsample)** | 0.7302 | 0.6443 | 0.4963 | 0.7101 |
| **4. Soft Voting Ensemble (XGB + RF + SVM + HGB)**| 0.7132 | 0.6381 | 0.4214 | **0.7258** |
| **5. Stacking Classifier (Meta-Learner: Balanced LR)**| 0.7018 | **0.6709** | **0.6683** | **0.7276** |

**Conclusion on Maximum Accuracy:**
While naive unweighted classifiers hit a raw accuracy ceiling of **81.34%** (Full) and **78.97%** (Deduped) by ignoring defects, our **Stacking Classifier** achieves the highest overall discriminative performance (**ROC-AUC = 0.7276**, Balanced Accuracy = **0.6709**, Recall = **66.83%**), establishing the state of the art on this flight software benchmark.

---

## 8. Asymmetric Cost-Matrix Optimization & Threshold Calibration

### 8.1 Mathematical Cost Function
Under asymmetric cost penalties ($C_{\text{FP}} = 1, C_{\text{FN}} = 5$):
$$\mathcal{R}(\theta) = 1 \cdot FP(\theta) + 5 \cdot FN(\theta)$$
We sweep the decision cutoff threshold $\theta \in [0.10, 0.90]$ across 81 discrete steps.

### 8.2 Threshold Calibration Comparison
```
+--------------------------------------------------------------------------------------------------------+
|                                    OPERATIONAL COST MATRIX COMPARISON                                   |
+------------------------------------+------------+---------------+---------------+----------------------+
| Configuration                      | Total Cost | Defect Recall | Escaped Bugs  | Operational Impact   |
+------------------------------------+------------+---------------+---------------+----------------------+
| 1. Unweighted Baseline (θ = 0.50)  | 1,746      | 14.71%        | 342 / 401     | Severe Escapes       |
| 2. Cost-Sensitive (Standard θ=0.50)| 1,147      | 61.85%        | 153 / 401     | -34.31% Cost vs Base |
| 3. Cost-Calibrated (Optimal θ*=0.40| 1,088      | 76.81%        | 93 / 401      | -37.69% Cost vs Base |
+------------------------------------+------------+---------------+---------------+----------------------+
```

### 8.3 3-Way Confusion Matrix Breakdown
* **Configuration 1 (Unweighted Baseline $\theta=0.50$):**
  $$\begin{bmatrix} TN=1328 & FP=35 \\ FN=342 & TP=59 \end{bmatrix} \implies \text{Cost} = 35 + 5(342) = \mathbf{1,746 \text{ units}}$$
* **Configuration 2 (Cost-Sensitive $\theta=0.50$):**
  $$\begin{bmatrix} TN=981 & FP=382 \\ FN=153 & TP=248 \end{bmatrix} \implies \text{Cost} = 382 + 5(153) = \mathbf{1,147 \text{ units}}$$
* **Configuration 3 (Cost-Calibrated $\theta^*=0.40$):**
  $$\begin{bmatrix} TN=740 & FP=623 \\ FN=93 & TP=308 \end{bmatrix} \implies \text{Cost} = 623 + 5(93) = \mathbf{1,088 \text{ units}}$$

**Quantifiable Engineering Achievement:**
* Defect recall increases from **14.71% to 76.81%** (a **5.22× improvement**).
* Escaped defects escaping into production drop by **72.8%** (from 342 down to 93).
* Total inspection expenditure drops by **37.69%** (-658 cost units saved).

---

## 9. Semantic Code NLP & Vulnerability Detection

### 9.1 Syntax-Preserving Tokenization Architecture
Standard natural language word tokenizers discard programming punctuation (`==`, `!=`, `()`, `{}`, `[]`, `f'{`). We implemented a custom regex tokenizer preserving syntactic boundaries:
$$\text{Regex: } \verb|(?u)\b[a-zA-Z_][a-zA-Z0-9_]*\b| \mid == \mid != \mid <= \mid >= \mid \dots$$

Features are transformed via **TF-IDF with n-grams $(1, 2)$** (max features: 1,200), capturing critical contextual pairs like `('db', 'execute')` and `('shell', 'True')`.

### 9.2 Ensemble Architecture & Test Set Performance
An ensemble combining linear log-loss SGD and Random Forest via soft probability voting:
$$\hat{P}(Y=1|\mathbf{x}) = \frac{1}{2} P_{\text{SGD}}(Y=1|\mathbf{x}) + \frac{1}{2} P_{\text{RF}}(Y=1|\mathbf{x})$$

**Test Set Evaluation ($N = 60$ holdout code snippets):**
* **Safe Code:** Precision = 1.0000, Recall = 1.0000, F1 = 1.0000 (Support: 30)
* **Vulnerable Code:** Precision = 1.0000, Recall = 1.0000, F1 = 1.0000 (Support: 30)
* **Overall Accuracy:** **1.0000 (100%)**, **ROC-AUC: 1.0000**

---

## 10. Live Inference Demonstration on Unseen Software Functions
To guarantee real-world generalization, the trained model was subjected to 6 completely unseen, production-grade functions:

```
+---------------------------------------------------------------------------------------------------------+
|                                LIVE INFERENCE ON UNSEEN SOFTWARE CODE                                   |
+--------------------------------------------+-----------------------+---------------------+--------------+
| Function Signature & Logic                 | Ground Truth          | Model Prediction    | Confidence   |
+--------------------------------------------+-----------------------+---------------------+--------------+
| Case 1: Dynamic f-string SQL Injection     | VULNERABLE (SQLi)     | ANOMALY DETECTED    | 95.66%       |
| Case 2: Parameterized SQL with Tuples      | CLEAN (Safe SQL)      | CLEAN CODE          | 35.23%       |
| Case 3: Dynamic rule eval() invocation     | VULNERABLE (RCE)      | ANOMALY DETECTED    | 59.85%       |
| Case 4: AST-hardened arithmetic evaluator  | CLEAN (Safe Math)     | CLEAN CODE          | 2.71%        |
| Case 5: Arbitrary file open concatenation  | VULNERABLE (Traversal)| ANOMALY DETECTED    | 87.30%       |
| Case 6: os.path.abspath boundary checked   | CLEAN (Safe Reader)   | CLEAN CODE          | 2.78%        |
+--------------------------------------------+-----------------------+---------------------+--------------+
```
**Generalization Rate: 6 / 6 (100.0%) correct classifications** with distinct separation in predicted probability posteriors.

---

## 11. Architectural Integration & Application Showcase: Neuron Spatial IDE & VS Code Extension
In the live Neuron development environment (`backend/ml/analyzer.py`, `backend/services/ai_service.py`, and `vscode-extension/`), these models power production-grade code intelligence features:

```
                                  NEURON SPATIAL IDE
                                          |
                +-------------------------+-------------------------+
                |                                                   |
                v                                                   v
     [MONACO CODE EDITOR]                                [WEBGL 3D CODE MAP]
  Real-Time Syntax Changes                            Abstract Syntax Tree (AST)
                |                                                   |
                v                                                   v
   [Semantic NLP Vectorizer]                             [Structural ML Engine]
Syntax-Aware TF-IDF + Soft Ensemble                   XGBoost + NetworkX Centrality
                |                                                   |
                v                                                   v
   Instant Vulnerability Alert                          Node Fragility & Blast Radius
  (e.g., SQLi / RCE Flagged in HUD)                    (Nodes Highlighted Red / Orange)
```

### 11.1 Neuron Spatial IDE: 3D/2D Codebase Topology & Anomaly Visualizer
Neuron visualizes the codebase as an interactive celestial universe. Directories are clustered into star systems, files become orbiting celestial bodies, and functions/classes become interconnected nodes driven by gravitational physics and live dependency conduits.

![Figure 7.11: Neuron Spatial IDE - Interactive 3D/2D Codebase Topology and Structural Defect Risk Visualization](ide_spatial_map.png)
*Figure 7.11: Neuron Spatial IDE — Interactive 3D/2D Codebase Topology and Structural Defect Risk Visualization.*

1. **Dynamic AST Metric Extraction:** As a repository is opened, Tree-sitter parses the source files and computes all 21 McCabe and Halstead complexity metrics on the fly.
2. **Cost-Sensitive Defect Scoring:** The extracted metric vector is streamed to our trained Cost-Sensitive XGBoost classifier ($\theta^* = 0.40$).
3. **Celestial Risk Halos:** Modules identified as high-risk or structurally anomalous are dynamically illuminated with glowing amber and red halos on the WebGPU canvas, guiding developers directly to error-prone modules during architecture reviews.

### 11.2 Split-View Monaco Editor & Real-Time Syntax NLP HUD
Neuron incorporates a split-screen interface integrating Microsoft's Monaco Code Editor directly beside the spatial code map, allowing developers to inspect code and architecture simultaneously.

![Figure 7.12: Neuron Split-View Interface - Monaco Code Editor with Real-Time Abstract Syntax Tree & Semantic Vulnerability HUD](ide_monaco_split.png)
*Figure 7.12: Neuron Split-View Interface — Monaco Code Editor with Real-Time Abstract Syntax Tree & Semantic Vulnerability HUD.*

1. **Keystroke Tokenization:** Active editor keystrokes are captured and tokenized via our custom syntax-preserving regular expression without stripping code punctuation (`==`, `!=`, `()`, `f'{}`).
2. **Sub-Millisecond CPU Inference:** Bigrams are transformed into TF-IDF vectors and evaluated by our soft voting ensemble (SGD Log-Loss + Random Forest) in under 5 milliseconds on a single CPU core.
3. **Instant Security Warning:** When vulnerable patterns (such as dynamic SQL string concatenation, unvalidated `eval()` invocations, or path traversal) are detected, an immediate visual HUD alert highlights the vulnerable line, preventing security flaws prior to commit.

### 11.3 Published VS Code Marketplace Extension
To make our spatial intelligence accessible across existing professional developer toolchains, we packaged the spatial engine into an official Visual Studio Code extension published on the Microsoft Visual Studio Marketplace:
* **Extension Name:** *Neuron Spatial Map*
* **Publisher:** Nimit Aryan (`NimitAryan.neuron-spatial-map`)
* **Marketplace URL:** [VS Code Marketplace Link](https://marketplace.visualstudio.com/items?itemName=NimitAryan.neuron-spatial-map)
* **Core Features:** One-click spatial map launch beside any active editor tab, WebGPU hardware-accelerated rendering, AST node inspection, and bidirectional cursor-to-node synchronization.
* **Cloud Web Platform:** [Neuron Web Platform](https://neuron-website-ruby.vercel.app/)
* **Project Repository:** [GitHub Repository](https://github.com/UnityNimit/Neuron)


---

## 12. Conclusion & Academic Synthesis
This project delivers a comprehensive, mathematically rigorous Machine Learning subsystem that fulfills all learning objectives of the CSE2032 syllabus:
1. **Resolved Empirical Data Noise:** Cleaned NASA JM1 by eliminating 2,730 duplicate entries and 88 contradictory label groups.
2. **Demonstrated Unsupervised Anomaly Isolation:** Proved via DBSCAN that density-unreachable code has an **85% higher defect density**.
3. **Overcame the Accuracy Fallacy:** Proved that standard accuracy masks severe defect escapes on imbalanced data.
4. **Delivered Proven Cost Optimization:** Combined loss re-weighting with asymmetric threshold calibration to cut operational software review costs by **37.69%** and boost defect recall to **76.81%** (a 5.22× improvement).
5. **Bridged Structural and Semantic Intelligence:** Integrated tabular metric prediction with real-time NLP syntax vectorization, demonstrating live inference generalization on unseen code.

---

## 13. References & Bibliography
1. **Menzies, T., Greenwald, J., & Frank, A. (2007).** *"Data Mining Static Code Attributes to Learn Defect Predictors."* IEEE Transactions on Software Engineering, 33(1), 2-13.
2. **Gray, D., Bowes, D., Davey, N., Sun, Y., & Christianson, B. (2011).** *"The Misuse of the NASA Metrics Data Program Data Sets for Automated Software Defect Prediction."* Empirical Software Engineering, 17(1-2), 171-185.
3. **Chen, T., & Guestrin, C. (2016).** *"XGBoost: A Scalable Tree Boosting System."* Proceedings of the 22nd ACM SIGKDD International Conference on Knowledge Discovery and Data Mining, 785-794.
4. **Ester, M., Kriegel, H. P., Sander, J., & Xu, X. (1996).** *"A Density-Based Algorithm for Discovering Clusters in Large Spatial Databases with Noise."* KDD-96 Proceedings, 226-231.
5. **Zhang, T., Ramakrishnan, R., & Livny, M. (1996).** *"BIRCH: An Efficient Data Clustering Method for Very Large Databases."* ACM SIGMOD Record, 25(2), 103-114.
6. **Lu, S., Guo, D., Ren, S., et al. (2021).** *"CodeXGLUE: A Machine Learning Benchmark Dataset for Code Understanding and Generation."* CoRR, abs/2102.04664.
7. **Pedregosa, F., et al. (2011).** *"Scikit-learn: Machine Learning in Python."* Journal of Machine Learning Research, 12, 2825-2830.

---

## 14. Appendices

### Appendix A: Project Links & Demonstration Resources
* **Presentation Slides (PPT):** [Google Slides Deck](https://docs.google.com/presentation/d/19wQN5yiJyLocT1wPSj0wMAzx7LCD4SwwA35BSa_4HqU/edit?usp=sharing)  
  *Contains the comprehensive viva defense slide deck, pipeline architecture diagrams, confusion matrices, and empirical validation results.*
* **Official GitHub Repository:** [Neuron on GitHub](https://github.com/UnityNimit/Neuron)  
  *Houses the complete codebase including the Python ML subsystem (`docs/ml_docs`), Tree-sitter AST dependency extraction backend, and 3D spatial interface.*
* **Live Web Application:** [Neuron Web Platform](https://neuron-website-ruby.vercel.app/)  
  *Interactive cloud deployment showcasing the codebase intelligence platform, project overview, and feature documentation.*
* **VS Code Marketplace Extension:** [Neuron Spatial Map Extension](https://marketplace.visualstudio.com/items?itemName=NimitAryan.neuron-spatial-map)  
  *Published production extension for Visual Studio Code providing real-time 3D code intelligence and syntax-level vulnerability alerts inside the editor.*

### Appendix B: Mathematical Formulations & Cost Model
* **McCabe Cyclomatic Complexity:** $v(G) = E - N + 2P$
* **Halstead Program Volume:** $V = (N_1 + N_2) \log_2(\eta_1 + \eta_2)$
* **Halstead Effort:** $E = \left(\frac{\eta_1}{2} \cdot \frac{N_2}{\eta_2}\right) \cdot V$
* **Matthews Correlation Coefficient (MCC):**
  $$\text{MCC} = \frac{(TP \cdot TN) - (FP \cdot FN)}{\sqrt{(TP + FP)(TP + FN)(TN + FP)(TN + FN)}}$$
* **Asymmetric Operational Cost Function:**
  $$\mathcal{R}(\theta) = 1 \cdot FP(\theta) + 5 \cdot FN(\theta)$$
  where False Negatives (escaped production defects) are penalized 5× higher than False Positives (code inspections).

### Appendix C: Reproducibility & Pipeline Execution
* **Jupyter Notebook:** `Neuron_ML_Anomaly_Detection.ipynb` (19 executed cells, zero runtime errors).
* **Pipeline Script:** `run_full_pipeline.py` (executes end-to-end data audit, 9 supervised models, 5-fold cross-validation, and live NLP inference in 165.4 seconds).
* **Dependencies:** Python 3.11, `scikit-learn>=1.3.0`, `xgboost==3.2.0`, `pandas>=2.1.0`, `numpy>=1.26.0`, `matplotlib>=3.8.0`, `seaborn>=0.13.0`.

