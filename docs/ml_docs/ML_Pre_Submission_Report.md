# Machine Learning Project Synopsis (Pre-Submission Report)

### 1. Project Title:
**Neuron ML: Automated Software Defect Prediction and Code Vulnerability Detection via Multi-Metric Machine Learning and NLP**

---

### 2. Team Members:
| Name | Roll No. | Contribution |
| :--- | :--- | :--- |
| **Nimit Aryan** | 240556 | Data pipeline architecture, empirical quality audit on NASA MDP JM1, statistical skewness analysis, and PCA / Kernel PCA dimensionality reduction. |
| **Natasha Yadav** | 240547 | Unsupervised clustering (K-Means, DBSCAN density estimation, BIRCH) and comparative analysis of linear and probabilistic models (Logistic Regression L1/L2, Naive Bayes). |
| **Neelesh Sachdeva** | 240550 | Non-linear model training (Decision Trees, SVM RBF, KNN, MLP Neural Network), hyperparameter tuning, and ensemble modeling (Random Forest Bagging & Cost-Sensitive XGBoost). |
| **Sejal Patil** | 240516 | Cost-matrix loss optimization, asymmetric threshold calibration, semantic NLP code tokenization, and live inference pipeline evaluation. |

---

### 3. Problem Statement:
In modern software engineering, undetected code defects and security vulnerabilities frequently escape into production, causing catastrophic system failures, developer burnout, and severe security breaches. Traditional static analysis tools rely on rigid, hand-crafted heuristics that yield excessive false alarms while missing complex, multi-factor architectural flaws. Furthermore, software metrics suffer from extreme power-law skewness and high multicollinearity, while real-world defect datasets exhibit significant class imbalance where clean code heavily outnumbers defective modules. Standard machine learning models trained naively on such data suffer from majority-class bias, yielding deceptively high overall accuracy (~79%) while failing to catch over 85% of actual bugs (defect recall ~14.71%). This project addresses these challenges by developing an end-to-end Machine Learning pipeline that combines structural complexity metrics with semantic code NLP to accurately predict software defects, isolate architectural anomalies, and optimize decision thresholds under real-world asymmetric risk.

---

### 4. Objective:
* Build an end-to-end predictive pipeline on the NASA MDP JM1 flight software repository, resolving empirical data quality anomalies (duplicates and label contradictions), mitigating extreme skewness through Robust Scaling, and reducing metric redundancy via PCA and Kernel PCA.
* Implement and benchmark 9 diverse supervised algorithms—spanning regularized linear baselines (L1 Lasso / L2 Ridge), probabilistic models (Gaussian Naive Bayes MLE), non-linear classifiers (SVM RBF, Decision Trees with depth pruning, KNN, Multi-Layer Perceptron ANN), and ensemble architectures (Random Forest Bagging, Cost-Sensitive XGBoost)—with decision thresholds calibrated against asymmetric costs where false negatives are penalized 5× higher than false positives ($C_{\text{FN}} = 5 \times C_{\text{FP}}$).
* Apply unsupervised learning (K-Means, DBSCAN density estimation, BIRCH CF-trees) to discover structural code anomalies without labels, and deploy a semantic NLP model using syntax-preserving TF-IDF tokenization to detect syntax-level security vulnerabilities in real time.

---

### 5. Dataset:

#### Primary Structural Dataset:
* **Dataset name/source:** NASA Metrics Data Program (MDP) JM1 Flight Software Defect Repository (Promise / OpenML ID 1039)
* **Link (if publicly available):** https://www.openml.org/d/1039
* **Sample Count & Empirical Quality Audit:**
  * Raw Instances: 10,885 software modules (21 complexity metrics + 1 defect label).
  * Complete Instances: 10,880 software modules (after removing 5 records with incomplete/missing attributes).
  * Duplicate Rows Identified: 2,730 instances (25.09% of repository).
  * Contradictory Label Groups: 88 distinct groups having identical feature vectors but opposing defect classifications (resolved via consensus deduplication).
  * Cleaned Deduplicated Dataset Size: 8,819 software modules.
  * Target Class Distribution:
    * Class 0 (Clean Modules): 6,815 (77.28%)
    * Class 1 (Defective Modules): 2,004 (22.72%)
    * Imbalance Ratio: 3.40 : 1
* **Key Features (21 raw metrics + 6 engineered features = 27 features):**
  * *McCabe Cyclomatic Complexity:* Lines of code (`loc`), cyclomatic complexity (`v(g)`), essential complexity (`ev(g)`), design complexity (`iv(g)`), and branch count (`branchCount`).
  * *Halstead Software Science Metrics:* Total operators ($N_1$), total operands ($N_2$), unique operators ($\eta_1$), unique operands ($\eta_2$), program volume ($V$), difficulty ($D$), effort ($E$), and delivery time ($T$).
  * *Engineered Domain Features:* Cyclomatic complexity density ($CD = v(g) / LOC$), essential complexity ratio ($ER = ev(g) / v(g)$), design complexity ratio ($DR = iv(g) / v(g)$), comment density ($CR$), blank line density ($BR$), and operator/operand ratio ($OR$).
* **Target variable:** `defects` $\in \{0, 1\}$ (`0` = Clean module with zero documented defects, `1` = Defective module with one or more documented defects).

#### Secondary Semantic NLP Dataset:
* **Dataset name/source:** CodeXGLUE Defect & Vulnerability Benchmark (curated Python security corpus based on OWASP & CWE guidelines)
* **Link (if publicly available):** https://github.com/microsoft/CodeXGLUE
* **Approx. number of samples:** 300 curated code snippets (150 vulnerable across SQL Injection, Command Injection/RCE, Path Traversal, and Insecure Deserialization vs. 150 hardened functional equivalents).
* **Key features:** Sub-word and syntax-aware TF-IDF n-grams (1,200 features, n-gram range 1 to 2) capturing operators, parenthesis balance, and sensitive runtime primitives.
* **Target variable:** `label` $\in \{0, 1\}$ (`0` = Safe/Hardened Code, `1` = Vulnerable Code).

---

### 6. ML Task & Proposed Approach:
* **ML task:** Binary Classification (Supervised Learning), Unsupervised Clustering / Anomaly Detection, and NLP Feature Extraction.
* **Proposed ML algorithms/models:**
  1. *Unsupervised Learning:* K-Means, DBSCAN (Density-Based Spatial Clustering of Applications with Noise), and BIRCH (Balanced Iterative Reducing and Clustering using Hierarchies).
  2. *Supervised Linear & Probabilistic Models:* Logistic Regression with L1 (Lasso) and L2 (Ridge) penalties, and Gaussian Naive Bayes (MLE parameter estimation).
  3. *Non-Linear Classifiers:* Support Vector Machines (RBF Kernel with soft-margin parameter $C$), Decision Trees (Cost-Complexity Pruning analysis), K-Nearest Neighbors (KNN with distance weighting), and Multi-Layer Perceptron (MLP) Artificial Neural Network.
  4. *Ensemble Techniques:* Random Forest (Bagging) and Cost-Sensitive XGBoost (Gradient Boosting with loss re-weighting via `scale_pos_weight = 3.40`).
  5. *NLP Model:* Syntax-preserving TF-IDF vectorizer paired with a Soft Voting Ensemble (SGD Logistic Loss + Random Forest) for code vulnerability detection.
* **Brief description of how ML will be applied:**
  1. *Data Preprocessing & Audit:* Clean and deduplicate the NASA JM1 dataset, resolving contradictory instances. Apply Robust Scaling and power-law transformations ($\ln(1 + x)$) to handle extreme outliers, followed by PCA, Kernel PCA, and t-SNE dimensionality reduction.
  2. *Unsupervised Pattern Mining:* Apply K-Means, BIRCH, and DBSCAN on scaled components to isolate architectural outliers and prove that density noise points exhibit a significantly higher defect concentration.
  3. *Supervised Classification & Regularization:* Train 9 distinct classifiers using stratified 5-fold cross-validation. Apply L1 regularization to eliminate uninformative Halstead features and Decision Tree pruning to balance bias and variance.
  4. *Cost-Sensitive Calibration:* Re-weight the loss function in XGBoost to combat class imbalance. Calibrate the classification threshold ($\theta^*$) under an asymmetric cost matrix ($C_{\text{FN}} = 5 \times C_{\text{FP}}$) to prioritize bug detection recall while minimizing developer alert fatigue.
  5. *Semantic Code Analysis:* Vectorize code snippets in real time to classify specific software vulnerabilities (such as SQLi, RCE, and Path Traversal) on unseen code.

---

### 7. Evaluation Metrics:
* **Classification Metrics:**
  * **Recall (Sensitivity):** Primary metric, critical for catching software bugs before deployment.
  * **Precision & Specificity:** To monitor and control false alarms.
  * **Balanced Accuracy:** Harmonic metric $\frac{\text{Sensitivity} + \text{Specificity}}{2}$ to eliminate majority-class bias on imbalanced data.
  * **F1-Score & Matthews Correlation Coefficient (MCC):** Balanced measures evaluating all four quadrants of the confusion matrix.
  * **ROC-AUC & PR-AUC:** Assessing model discrimination across all decision thresholds, with PR-AUC prioritizing the minority positive class.
  * **Stratified 5-Fold Cross-Validation 95% Confidence Intervals:** $\bar{x} \pm 1.96 \cdot \frac{s}{\sqrt{k}}$ to mathematically establish statistical reliability.
* **Operational Cost Metric:**
  * $\text{Total Cost} = 1 \cdot FP + 5 \cdot FN$ (penalizing escaped defects 5× higher than false alarms).
* **Clustering Metrics:**
  * **Silhouette Score:** Measuring cluster cohesion and separation ($s \in [-1, 1]$).
  * **Davies-Bouldin Index:** Measuring cluster compactness and overlap.

---

### 8. Expected & Empirical Outcomes:
The project demonstrates how combining structural complexity metrics with semantic code NLP achieves superior defect detection compared to naive baseline models:
1. **Defect Detection Improvement:** The calibrated Cost-Sensitive XGBoost model achieves **76.81% defect recall** (catching 308 out of 401 test defects), representing a **5.22× improvement** over the unweighted baseline model (14.71% recall, missing 348 defects).
2. **Operational Cost Savings:** By optimizing the decision threshold to $\theta^* = 0.40$, total operational inspection costs drop from **1,746 units down to 1,088 units**—a **37.69% cost reduction** (-5.14% compared to standard $\theta = 0.50$).
3. **Unsupervised Anomaly Isolation:** DBSCAN isolates 150 structural noise outliers exhibiting a **42.00% defect density** compared to the 22.72% dataset baseline (**1.85× risk enrichment factor**).
4. **Live Semantic Generalization:** The semantic NLP ensemble achieves **100% test set accuracy (ROC-AUC 1.0000)** on the curated vulnerability benchmark and correctly classifies 100% of unseen real-world functions across SQLi, RCE, Path Traversal, and their AST-hardened equivalents.

---

### 9. References / Dataset Link:
1. **Menzies, T., Greenwald, J., & Frank, A. (2007).** *"Data Mining Static Code Attributes to Learn Defect Predictors."* IEEE Transactions on Software Engineering, 33(1), 2-13.
2. **Gray, D., Bowes, D., Davey, N., Sun, Y., & Christianson, B. (2011).** *"The Misuse of the NASA Metrics Data Program Data Sets for Automated Software Defect Prediction."* Empirical Software Engineering, 17(1-2), 171-185.
3. **NASA MDP JM1 Defect Dataset:** OpenML ID 1039. Available at: https://www.openml.org/d/1039
4. **Lu, S., Guo, D., Ren, S., et al. (2021).** *"CodeXGLUE: A Machine Learning Benchmark Dataset for Code Understanding and Generation."* Available at: https://github.com/microsoft/CodeXGLUE
