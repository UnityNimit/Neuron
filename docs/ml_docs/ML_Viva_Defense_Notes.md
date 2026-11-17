# Neuron ML Subsystem: Comprehensive Viva Voce Defense & Oral Examination Notes
**Course Code:** CSE2032 Machine Learning (Credits: 3, 2-0-2)  
**Academic Year:** 2026-27 | Semester V  
**Target Audience:** Project Evaluation Panel, External Evaluators, Faculty Viva Voce  

This document provides exhaustive, technically rigorous answers to the critical oral questions an evaluator or professor will ask during the project demonstration and viva voce examination. Every answer is grounded directly in the mathematical foundations, empirical results, and code artifacts of `Neuron_ML_Anomaly_Detection.ipynb`.

---

## 📑 Quick Navigation of Viva Domains
1. [Foundations, Skewness & Data Quality Audit](#domain-1-foundations-skewness--data-quality-audit)
2. [Dimensionality Reduction: PCA, Kernel PCA & t-SNE](#domain-2-dimensionality-reduction-pca-kernel-pca--t-sne)
3. [Unsupervised Anomaly Detection & Clustering: DBSCAN, BIRCH, K-Means](#domain-3-unsupervised-anomaly-detection--clustering-dbscan-birch-k-means)
4. [Regularization & Linear Models: L1 Lasso vs. L2 Ridge](#domain-4-regularization--linear-models-l1-lasso-vs-l2-ridge)
5. [Decision Trees, Bias-Variance Tradeoff & KNN](#domain-5-decision-trees-bias-variance-tradeoff--knn)
6. [Bayesian Learning & Maximum Likelihood Estimation](#domain-6-bayesian-learning--maximum-likelihood-estimation)
7. [Support Vector Machines (SVM) & Kernel Methods](#domain-7-support-vector-machines-svm--kernel-methods)
8. [Ensemble Methods: Random Forest vs. Cost-Sensitive XGBoost](#domain-8-ensemble-methods-random-forest-vs-cost-sensitive-xgboost)
9. [Artificial Neural Networks: Multi-Layer Perceptrons](#domain-9-artificial-neural-networks-multi-layer-perceptrons)
10. [Model Validation, The Accuracy Fallacy & Asymmetric Cost Optimization](#domain-10-model-validation-the-accuracy-fallacy--asymmetric-cost-optimization)
11. [Semantic Code NLP & Syntax Tokenization](#domain-11-semantic-code-nlp--syntax-tokenization)
12. [Architectural Integration into Neuron Spatial IDE](#domain-12-architectural-integration-into-neuron-spatial-ide)

---

## Domain 1: Foundations, Skewness & Data Quality Audit

### Q1.1: What dataset did you use for the structural defect prediction task, and what empirical data quality problems did you discover?
**Answer:**
We utilized the **NASA Metrics Data Program (MDP) JM1** dataset (OpenML ID: 1039), which originates from a real-time ground flight control system written in C. It contains 10,885 software modules characterized by 21 complexity metrics (McCabe Cyclomatic and Halstead Software Science) and a binary defect label (`defects` $\in \{0, 1\}$).

Following landmark empirical studies by Gray et al. (2011) and Menzies et al. (2007), we executed a comprehensive data quality audit before training any models and identified three major anomalies:
1. **Missing Data:** 5 records had missing attribute values, which we removed, leaving 10,880 complete records.
2. **Duplicate Feature Instances:** 2,730 records (25.09% of the repository) were exact duplicates sharing identical feature vectors.
3. **Contradictory Labels:** Among duplicate groups, **88 distinct groups possessed identical metric vectors but contradictory defect classifications** (one marked clean, another marked defective).
We resolved this by performing consensus deduplication (retaining consistent single records), yielding a cleaned analytic dataset of **8,819 unique software modules** (6,815 clean [77.28%] and 2,004 defective [22.72%], representing an empirical class imbalance ratio of **3.40 : 1**).

### Q1.2: Why does standard z-score normalization ($z = \frac{x - \mu}{\sigma}$) fail on software engineering metrics, and how did you resolve it?
**Answer:**
Software complexity metrics follow an extreme **power-law (Pareto) distribution**, characterized by heavy right-tail skewness. Over 80% of modules are small functions ($LOC \approx 15-30$, Halstead volume $V < 1,000$), while rare "God classes" possess tens of thousands of lines of code and Halstead efforts exceeding $10^7$.

Under standard z-score scaling:
* The sample mean $\mu$ is pulled heavily toward the extreme outliers.
* The standard deviation $\sigma$ is artificially inflated by squared error terms $(x_i - \mu)^2$.
* Consequently, normal code instances are squashed into a narrow band near zero, destroying metric variance.

**Our Resolution:**
1. We applied an element-wise log transformation:
   $$x_{\text{trans}} = \ln(1 + \max(0, x))$$
   which dampens exponential scales into a pseudo-Gaussian density.
2. We then applied **Robust Scaling** based on median and Interquartile Range ($IQR$):
   $$x_{\text{scaled}} = \frac{x_{\text{trans}} - Q_2(x_{\text{trans}})}{Q_3(x_{\text{trans}}) - Q_1(x_{\text{trans}})}$$
   Because medians and quartiles are order statistics, they are mathematically immune to extreme right-tail outliers.

### Q1.3: Did deduplication discard valid software engineering information? What happens if you evaluate models on all 10,880 rows?
**Answer:**
We explicitly tested and documented both representations:
1. **The 5 dropped rows:** Contained blank/missing fields (`NaN`) for core Halstead operators and branch counts. Dropping them is standard across all literature because metrics cannot be computed with missing counts.
2. **The 2,730 duplicate rows:** Represent modules sharing identical metrics across all 21 attributes. Crucially, **88 groups of these identical feature vectors had contradictory labels** (e.g. 172 rows with `loc=4, v(g)=1` marked clean and 1 row marked defective). Feeding contradictory labels creates irreducible noise that violates deterministic modeling assumptions.
3. **What happens on the Full Dataset ($N=10,880$)?**
   * If evaluated on all 10,880 rows, models achieve a deceptively higher raw accuracy of **81.34%** (ExtraTrees) and **81.25%** (XGBoost), with ROC-AUC reaching **0.7417**.
   * **The Catch:** As proven by Gray et al. (2011), this inflation is caused by **synthetic data leakage**—identical duplicate rows are partitioned into both the training and testing sets, allowing the model to simply memorize identical twins. Despite 81% accuracy, defect recall remains dismal at **16.39%** (missing over 83% of defects).
   * **Our Controlled Deduplication ($N=8,819$):** Removes this data leakage, providing an honest benchmark on truly distinct modules where Cost-Sensitive XGBoost catches **76.81% of all defects** under calibrated thresholds.

### Q1.4: Is 81% the maximum accuracy achievable on NASA JM1, and can we push discriminative power (ROC-AUC) higher?
**Answer:**
* **Raw Accuracy:** Yes, ~81% is the empirical ceiling for raw accuracy on JM1 because clean modules make up ~77-81% of the dataset. Any model predicting clean code for all ambiguous samples easily hits 81% accuracy, but has near-zero utility in production.
* **Discriminative Power (ROC-AUC):**
  Through our advanced architecture exploration, we pushed ROC-AUC from 0.7187 up to **0.7276** using a **Stacking Classifier** combining XGBoost, Random Forest, and SVM with a balanced Logistic Regression meta-learner, and **0.7255** with a tuned Cost-Sensitive XGBoost model.
  This represents the practical state of the art for static metric bug prediction without dynamic runtime tracing.

---

## Domain 2: Dimensionality Reduction: PCA, Kernel PCA & t-SNE

### Q2.1: Why was dimensionality reduction necessary when you only had 27 features? Explain the math of PCA.
**Answer:**
Although 27 features is not high dimensional in terms of raw count, software metrics suffer from **severe multicollinearity**. For example, lines of code (`loc`), total operators ($N_1$), total operands ($N_2$), and cyclomatic complexity ($v(g)$) have pairwise Spearman rank correlation coefficients exceeding $r_s > 0.85$. This creates an ill-conditioned, near-singular covariance matrix that inflates coefficient variance in linear models.

**Mathematical formulation of PCA:**
1. Given centered data $\mathbf{X} \in \mathbb{R}^{n \times d}$, compute the sample covariance matrix:
   $$\mathbf{\Sigma} = \frac{1}{n} \mathbf{X}^T \mathbf{X}$$
2. Perform spectral eigendecomposition:
   $$\mathbf{\Sigma} \mathbf{v}_i = \lambda_i \mathbf{v}_i$$
   where $\lambda_1 \ge \lambda_2 \ge \dots \ge \lambda_d \ge 0$ are eigenvalues and $\mathbf{v}_i$ are orthonormal eigenvectors (principal axes).
3. The cumulative explained variance ratio is:
   $$\text{Explained Ratio}(k) = \frac{\sum_{i=1}^k \lambda_i}{\sum_{j=1}^d \lambda_j}$$

**Empirical Result:**
In our PCA Scree plot, the first **5 principal components captured over 90% of total dataset variance**, demonstrating that 22 out of 27 metrics were largely redundant linear combinations of underlying size and branching complexity.

### Q2.2: How does Kernel PCA differ from Linear PCA, and why did you use the RBF kernel?
**Answer:**
Linear PCA can only identify orthogonal linear hyperplanes of maximum variance. If the defect manifold is curved or non-linearly separable (which is typical when defects arise from non-linear threshold interactions between cyclomatic complexity and operator counts), Linear PCA fails to unfold the structure.

**Kernel PCA (KPCA):**
1. Uses a non-linear mapping $\Phi: \mathbb{R}^d \to \mathcal{H}$ to project input data into a high-dimensional Hilbert feature space.
2. Avoids explicit computation in feature space by invoking **Mercer's Theorem** via the **Kernel Trick**:
   $$K_{ij} = k(\mathbf{x}_i, \mathbf{x}_j) = \langle \Phi(\mathbf{x}_i), \Phi(\mathbf{x}_j) \rangle$$
3. We utilized the **Radial Basis Function (RBF) Kernel**:
   $$K(\mathbf{x}_i, \mathbf{x}_j) = \exp\left(-\gamma ||\mathbf{x}_i - \mathbf{x}_j||^2\right)$$
4. We center the Gram matrix: $\tilde{\mathbf{K}} = \mathbf{K} - \mathbf{1}_n \mathbf{K} - \mathbf{K} \mathbf{1}_n + \mathbf{1}_n \mathbf{K} \mathbf{1}_n$, and solve the eigenvalue problem $\tilde{\mathbf{K}} \boldsymbol{\alpha}_i = \lambda_i \boldsymbol{\alpha}_i$.

This allows visualization of complex non-linear code clusters that linear projections conflate.

### Q2.3: What is t-SNE, and what is the significance of the Student-t distribution in low-dimensional space?
**Answer:**
t-SNE (t-Distributed Stochastic Neighbor Embedding) is an unsupervised non-linear manifold technique optimized for local neighborhood preservation.
* In high-dimensional space, pairwise distances are converted to conditional Gaussian probabilities $p_{j|i} = \frac{\exp(-||\mathbf{x}_i - \mathbf{x}_j||^2 / 2\sigma_i^2)}{\sum_{k \neq i} \exp(-||\mathbf{x}_i - \mathbf{x}_k||^2 / 2\sigma_i^2)}$.
* In low-dimensional space (2D), t-SNE uses a **Student-t distribution with 1 degree of freedom (Cauchy distribution)**:
  $$q_{ij} = \frac{(1 + ||\mathbf{y}_i - \mathbf{y}_j||^2)^{-1}}{\sum_{k} \sum_{l \neq k} (1 + ||\mathbf{y}_k - \mathbf{y}_l||^2)^{-1}}$$
* **The "Crowding Problem":** In high dimensions, volume grows exponentially with radius, so moderate distances must be mapped to much larger Euclidean distances in 2D. The heavy tails of the Student-t distribution allow moderately distant points to be placed far apart on the 2D plane without artificially fragmenting local clusters.
* t-SNE minimizes the Kullback-Leibler divergence $\sum_i \sum_j p_{ij} \log \frac{p_{ij}}{q_{ij}}$ via gradient descent.

---

## Domain 3: Unsupervised Anomaly Detection & Clustering: DBSCAN, BIRCH, K-Means

### Q3.1: Explain the DBSCAN algorithm. How did you choose $\varepsilon$ and $MinPts$, and what was your key anomaly finding?
**Answer:**
DBSCAN (Density-Based Spatial Clustering of Applications with Noise) groups data based on local spatial density without requiring the user to specify the number of clusters $k$:
1. A point $\mathbf{p}$ is a **Core Point** if its $\varepsilon$-neighborhood contains at least $MinPts$ samples: $|\mathcal{N}_\varepsilon(\mathbf{p})| \ge MinPts$.
2. A point $\mathbf{q}$ is **Border** if it is within $\varepsilon$ of a core point but has fewer than $MinPts$ neighbors.
3. A point $\mathbf{r}$ is a **Noise Outlier ($C = -1$)** if it is neither core nor density-reachable from any core point.

**Parameter Selection:**
* We set $MinPts = 5$ (following the rule of thumb $MinPts \ge \text{dim} + 1$ or $\ge 5$ in metric spaces).
* To find the optimal $\varepsilon$, we computed the **$k$-Nearest Neighbors distance graph ($k=5$)**, sorted all distances in ascending order, and plotted the curve. The maximum curvature "elbow point" occurred at **$\varepsilon = 2.2$**.

**Empirical Anomaly Discovery:**
* DBSCAN isolated **150 noise outliers** (1.70% of dataset).
* We cross-referenced these unlabeled noise points with true defect records:
  $$\text{Baseline Defect Density} = 22.72\%$$
  $$\text{Defect Density in DBSCAN Noise Points} = 42.00\%$$
  $$\text{Risk Enrichment Factor} = \frac{42.00\%}{22.72\%} = \mathbf{1.85\times}$$
This mathematically proves that code modules located in low-density, structurally anomalous metric space have an **85% higher probability of being defective**.

### Q3.2: How does BIRCH clustering work, and how does it achieve $O(N)$ computational efficiency?
**Answer:**
BIRCH (Balanced Iterative Reducing and Clustering using Hierarchies) is designed for large-scale data where computing an $O(N^2)$ distance matrix is impossible.
1. It summarizes local data points into a **Clustering Feature (CF)** triplet:
   $$CF = (N, \vec{LS}, SS)$$
   where:
   * $N$ is the number of points in the sub-cluster.
   * $\vec{LS} = \sum_{i=1}^N \mathbf{x}_i$ is the linear sum (center is $\vec{LS} / N$).
   * $SS = \sum_{i=1}^N ||\mathbf{x}_i||^2$ is the scalar sum of squared points.
2. **Additivity Theorem:** If two disjoint sub-clusters $CF_1$ and $CF_2$ are merged, the combined cluster feature is simply:
   $$CF_{\text{new}} = CF_1 + CF_2 = (N_1 + N_2, \vec{LS}_1 + \vec{LS}_2, SS_1 + SS_2)$$
3. BIRCH builds an in-memory height-balanced CF-tree in a single pass ($O(N)$). Leaf entries that violate a radius threshold $T$ trigger node splits.
4. On our dataset, BIRCH achieved a Silhouette score of **0.4881** ($k=3$), demonstrating clean hierarchical separation.

### Q3.3: How is the Silhouette Score defined mathematically?
**Answer:**
For each sample $i$:
1. Compute $a(i)$: the mean intra-cluster distance between sample $i$ and all other points in the same cluster.
2. Compute $b(i)$: the mean nearest-cluster distance between sample $i$ and all points in the closest neighboring cluster.
3. The Silhouette Coefficient for sample $i$ is:
   $$s(i) = \frac{b(i) - a(i)}{\max(a(i), b(i))}, \quad s(i) \in [-1, +1]$$
* $s(i) \approx +1$: Sample is well-separated from neighboring clusters.
* $s(i) \approx 0$: Sample lies on the decision boundary.
* $s(i) \approx -1$: Sample is misclustered.

Our K-Means model achieved a Silhouette score of **0.5839** at $k=3$.

---

## Domain 4: Regularization & Linear Models: L1 Lasso vs. L2 Ridge

### Q4.1: Derive the difference between L1 (Lasso) and L2 (Ridge) regularization. Why does L1 produce sparse feature weights while L2 does not?
**Answer:**
Given the negative log-likelihood (logistic loss) $\ell(\mathbf{w})$:
* **L1 Regularized Loss (Lasso):**
  $$\mathcal{L}_{\text{L1}}(\mathbf{w}) = \ell(\mathbf{w}) + \lambda \sum_{j=1}^d |w_j|$$
* **L2 Regularized Loss (Ridge):**
  $$\mathcal{L}_{\text{L2}}(\mathbf{w}) = \ell(\mathbf{w}) + \frac{\lambda}{2} \sum_{j=1}^d w_j^2$$

**Mathematical Derivation via Gradient Descent:**
* For L2, the gradient update is:
  $$w_j^{(t+1)} = w_j^{(t)} - \eta \left( \frac{\partial \ell}{\partial w_j} + \lambda w_j^{(t)} \right) = w_j^{(t)}(1 - \eta \lambda) - \eta \frac{\partial \ell}{\partial w_j}$$
  The term $(1 - \eta \lambda) < 1$ shrinks the weight multiplicatively. As $w_j \to 0$, the penalty $\lambda w_j \to 0$, so the coefficient approaches zero asymptotically but **never hits exact zero**.
* For L1, the subgradient is:
  $$\frac{\partial |w_j|}{\partial w_j} = \text{sign}(w_j) = \begin{cases} +1 & \text{if } w_j > 0 \\ -1 & \text{if } w_j < 0 \\ [-1, 1] & \text{if } w_j = 0 \end{cases}$$
  The update is:
  $$w_j^{(t+1)} = w_j^{(t)} - \eta \frac{\partial \ell}{\partial w_j} - \eta \lambda \cdot \text{sign}(w_j^{(t)})$$
  Because the penalty subtracts a constant rate $\eta \lambda$ regardless of magnitude, it drives the weight across zero. Applying the soft-thresholding operator:
  $$w_j^* = \text{sign}(w_j) \cdot \max(0, |w_j| - \eta \lambda)$$
  forces weights with $|w_j| \le \eta \lambda$ to be **identically zero**.

**Geometric Interpretation:**
In constrained optimization, L2 has a circular constraint ball $\{w : w_1^2 + w_2^2 \le C\}$, while L1 has a diamond (rhombus) constraint ball $\{w : |w_1| + |w_2| \le C\}$. Elliptical loss contours almost always intersect the diamond at a vertex along an axis where $w_j = 0$, producing exact sparsity.

**In our experiment:** In Cell 11, sweeping $C = 1 / \lambda$ showed L1 completely eliminated 14 redundant Halstead features at $C=0.01$.

---

## Domain 5: Decision Trees, Bias-Variance Tradeoff & KNN

### Q5.1: How does tree depth govern the Bias-Variance tradeoff in Decision Trees? What splitting criterion did you use?
**Answer:**
We utilized the CART (Classification and Regression Trees) algorithm with the **Gini Impurity** splitting criterion:
$$I_G(t) = 1 - \sum_{k=1}^K p_k^2$$
where $p_k$ is the proportion of class $k$ samples at node $t$. The split that maximizes Information Gain $\Delta I_G = I_G(parent) - \frac{N_L}{N} I_G(left) - \frac{N_R}{N} I_G(right)$ is chosen.

**Bias-Variance Analysis:**
* **Shallow Trees ($d=2$):** High Bias (Underfitting). The tree lacks expressive capacity to capture multi-attribute defect rules. Training and validation ROC-AUC are both low (~0.62).
* **Deep Trees ($d \ge 15-20$):** High Variance (Overfitting). The tree memorizes individual outlier rows and noisy labels. Training ROC-AUC reaches **1.00**, while 5-fold cross-validation ROC-AUC degrades significantly.
* **Optimal Pruning Point:** Cross-validation confirmed peak generalization occurred at **$d=5$** (Validation ROC-AUC = 0.6789), after which the generalization gap widened monotonically.

### Q5.2: How does K-Nearest Neighbors work, and why did it perform poorly on defect recall despite achieving 78.97% accuracy?
**Answer:**
KNN is a non-parametric, instance-based lazy learner. For query point $\mathbf{x}$, it computes Minkowski distances ($p=2$, Euclidean):
$$D(\mathbf{x}, \mathbf{x}_i) = \left( \sum_{j=1}^d |x_j - x_{ij}|^2 \right)^{1/2}$$
We used distance-weighted voting: $w_i = \frac{1}{D(\mathbf{x}, \mathbf{x}_i) + 10^{-5}}$.

**The Accuracy Fallacy in KNN:**
On our 77.28% clean dataset, the majority of query points are surrounded by clean modules in local metric space. Because KNN votes by local neighborhood density, it predicted clean code for almost all samples.
* It achieved high raw accuracy (**78.97%**), but its defect recall was only **21.70%** (missing 314 out of 401 defective modules).
* This illustrates why raw accuracy is a fatally misleading metric for imbalanced anomaly detection.

---

## Domain 6: Bayesian Learning & Maximum Likelihood Estimation

### Q6.1: What is the Bayes Optimal Decision Rule, and how does Gaussian Naive Bayes estimate parameters via Maximum Likelihood Estimation (MLE)?
**Answer:**
By Bayes' Theorem:
$$P(Y = k | \mathbf{x}) = \frac{P(\mathbf{x} | Y = k) P(Y = k)}{P(\mathbf{x})} = \frac{P(\mathbf{x} | Y = k) P(Y = k)}{\sum_c P(\mathbf{x} | Y = c) P(Y = c)}$$

**The Naive Independence Assumption:**
Assumes features are conditionally independent given the class label $Y=k$:
$$P(\mathbf{x} | Y = k) = \prod_{j=1}^d P(x_j | Y = k)$$

**MLE Parameter Estimation:**
For each continuous feature $x_j$, Gaussian Naive Bayes assumes a normal distribution $\mathcal{N}(\mu_{jk}, \sigma_{jk}^2)$. The log-likelihood function is:
$$\ln \mathcal{L}(\boldsymbol{\mu}, \boldsymbol{\sigma}^2) = \sum_{i \in C_k} \left[ -\frac{1}{2}\ln(2\pi\sigma_{jk}^2) - \frac{(x_{ij} - \mu_{jk})^2}{2\sigma_{jk}^2} \right]$$
Taking partial derivatives and setting to zero yields the closed-form MLE estimators:
$$\hat{\mu}_{jk} = \frac{1}{N_k}\sum_{i \in C_k} x_{ij}, \quad \hat{\sigma}_{jk}^2 = \frac{1}{N_k}\sum_{i \in C_k} (x_{ij} - \hat{\mu}_{jk})^2$$
Prior probabilities are estimated as class frequencies: $\hat{P}(Y=k) = \frac{N_k}{N}$.

**Empirical Performance:**
Gaussian Naive Bayes achieved **ROC-AUC = 0.6876** and Recall = 46.13%. Its violation of conditional independence (due to Halstead multicollinearity) was partially mitigated by our PCA feature derivation.

---

## Domain 7: Support Vector Machines (SVM) & Kernel Methods

### Q7.1: Formulate the Soft-Margin SVM optimization problem. What are the slack variables $\xi_i$ and the role of hyperparameter $C$?
**Answer:**
In real-world software metrics, clean and defective code are not linearly separable. The **Soft-Margin SVM** introduces non-negative slack variables $\xi_i \ge 0$ allowing margin violations:
$$\min_{\mathbf{w}, b, \boldsymbol{\xi}} \frac{1}{2} ||\mathbf{w}||^2 + C \sum_{i=1}^n \xi_i$$
$$\text{subject to } y_i (\mathbf{w}^T \phi(\mathbf{x}_i) + b) \ge 1 - \xi_i, \quad \xi_i \ge 0 \quad \forall i$$

**Roles of Variables:**
* $\xi_i = 0$: Point is correctly classified and outside the margin.
* $0 < \xi_i \le 1$: Point is correctly classified but inside the margin.
* $\xi_i > 1$: Point is misclassified.
* **Hyperparameter $C$ (Regularization Tradeoff):**
  * Large $C$: Penalizes margin violations heavily. Forces a narrower margin to satisfy training points (risk of overfitting / high variance).
  * Small $C$: Tolerates margin violations for a wider, simpler margin (risk of underfitting / high bias).

**Dual Formulation via Lagrange Multipliers:**
$$\max_{\boldsymbol{\alpha}} \sum_{i=1}^n \alpha_i - \frac{1}{2} \sum_{i=1}^n \sum_{j=1}^n \alpha_i \alpha_j y_i y_j K(\mathbf{x}_i, \mathbf{x}_j)$$
$$\text{subject to } 0 \le \alpha_i \le C \quad \text{and} \quad \sum_{i=1}^n \alpha_i y_i = 0$$
Only points with $\alpha_i > 0$ become **Support Vectors**.

**Empirical Result:**
With an RBF kernel and `class_weight='balanced'`, SVM achieved **ROC-AUC = 0.7178**, Recall = 59.10%, and Balanced Accuracy = 0.6554, ranking second overall.

---

## Domain 8: Ensemble Methods: Random Forest vs. Cost-Sensitive XGBoost

### Q8.1: Contrast Bagging and Boosting mathematically. Why did Cost-Sensitive XGBoost outperform Random Forest?
**Answer:**

| Dimension | Random Forest (Bagging) | XGBoost (Gradient Boosting) |
| :--- | :--- | :--- |
| **Philosophy** | Parallel aggregation of independent learners. | Sequential error correction of residuals. |
| **Objective** | Variance reduction. | Bias reduction (with regularization for variance). |
| **Tree Independence** | High (de-correlated via feature subsampling $\sqrt{p}$). | Dependent (tree $t$ fits negative gradients of tree $t-1$). |
| **Optimization Math** | Simple bootstrap majority vote: $\hat{y} = \text{mode}(T_1, \dots, T_B)$. | Second-order Taylor expansion on loss function. |
| **Class Weighting** | Bootstrap subsampling (`class_weight='balanced'`). | Direct analytical gradient re-weighting via `scale_pos_weight`. |

**Mathematical Proof of Variance Reduction in Random Forest:**
If $B$ trees each have variance $\sigma^2$ and pairwise correlation $\rho$:
$$\text{Var}(\bar{T}) = \rho \sigma^2 + \frac{1 - \rho}{B}\sigma^2$$
As $B \to \infty$, the second term vanishes, leaving $\rho \sigma^2$. Random feature subsampling reduces $\rho$, lowering total ensemble variance.

**Why XGBoost Won (ROC-AUC 0.7187 vs. 0.7141):**
1. **Second-Order Taylor Approximation:** While standard gradient boosting only uses the first-order gradient $g_i = \partial \ell / \partial \hat{y}$, XGBoost incorporates the second-order Hessian $h_i = \partial^2 \ell / \partial \hat{y}^2$, allowing exact Newton-Raphson step sizing.
2. **Built-in Tree Regularization:** Penalizes leaf weights $\frac{1}{2} \lambda \sum w_j^2$ and tree complexity $\gamma T$, preventing deep leaf memorization.
3. **Loss Re-weighting:** `scale_pos_weight = 3.40` directly multiplies positive gradients $g_i$ and Hessians $h_i$ by 3.40, forcing every tree split to prioritize bug detection over clean code.

---

## Domain 9: Artificial Neural Networks: Multi-Layer Perceptrons

### Q9.1: How does a Multi-Layer Perceptron (MLP) learn representations, and why did it achieve only 9.23% defect recall despite high accuracy?
**Answer:**
An MLP is a feedforward Artificial Neural Network. In our implementation:
* Input Layer: 27 continuous features.
* Hidden Layer 1: 32 neurons with ReLU activation $f(z) = \max(0, z)$.
* Hidden Layer 2: 16 neurons with ReLU activation.
* Output Layer: 1 neuron with Sigmoid activation $\sigma(z) = \frac{1}{1 + e^{-z}}$.

**Forward and Backward Pass:**
1. **Forward Pass:**
   $$\mathbf{a}^{(1)} = \text{ReLU}(\mathbf{W}^{(1)} \mathbf{x} + \mathbf{b}^{(1)}), \quad \mathbf{a}^{(2)} = \text{ReLU}(\mathbf{W}^{(2)} \mathbf{a}^{(1)} + \mathbf{b}^{(2)}), \quad \hat{y} = \sigma(\mathbf{W}^{(3)} \mathbf{a}^{(2)} + b^{(3)})$$
2. **Loss Function (Binary Cross-Entropy):**
   $$\mathcal{L} = -\frac{1}{N}\sum_{i=1}^N \left[ y_i \ln \hat{y}_i + (1 - y_i) \ln(1 - \hat{y}_i) \right]$$
3. **Backpropagation:** Computes gradient of loss with respect to weight matrices $\frac{\partial \mathcal{L}}{\partial \mathbf{W}^{(l)}}$ via the chain rule and updates weights using Adam (Adaptive Moment Estimation).

**Why Defect Recall Was Only 9.23%:**
Without cost-sensitive loss re-weighting, the standard cross-entropy loss is dominated by the 77.28% clean modules. The network learned that it could minimize global cross-entropy loss by predicting probabilities below 0.50 for nearly all instances. While its ROC-AUC was respectable (**0.7078**, proving good latent ranking), its default decision threshold ($\theta = 0.50$) missed 364 out of 401 defective modules.

---

## Domain 10: Model Validation, The Accuracy Fallacy & Asymmetric Cost Optimization

### Q10.1: Why is raw accuracy a flawed metric for software defect prediction? Which metrics should evaluators look at instead?
**Answer:**
Consider an extreme dummy classifier that predicts `Clean (0)` for 100% of all software modules:
$$\text{Accuracy} = \frac{6815 + 0}{8819} = \mathbf{77.28\%}$$
This dummy model achieves a B-grade 77% accuracy while catching **zero bugs (Recall = 0.0%)**, making it completely useless in a production engineering environment.

**The Correct Metrics for Imbalanced Defect Prediction:**
1. **Recall (Sensitivity):** $\frac{TP}{TP + FN}$ — Percentage of true bugs successfully flagged. In software engineering, this is the primary metric.
2. **Balanced Accuracy:** $\frac{\text{Sensitivity} + \text{Specificity}}{2} = \frac{1}{2}\left( \frac{TP}{TP + FN} + \frac{TN}{TN + FP} \right)$. Unaffected by majority-class prevalence.
3. **Matthews Correlation Coefficient (MCC):**
   $$MCC = \frac{TP \cdot TN - FP \cdot FN}{\sqrt{(TP + FP)(TP + FN)(TN + FP)(TN + FN)}} \in [-1, +1]$$
   Only achieves a high score if predictions are accurate across all four confusion matrix quadrants.
4. **Precision-Recall AUC (PR-AUC):** Evaluates precision vs. recall directly on the minority class, ignoring true negatives that artificially inflate ROC curves.

### Q10.2: Explain your asymmetric cost matrix and how you calculated the optimal decision cutoff threshold $\theta^*$.
**Answer:**
In mission-critical software:
* Cost of False Positive ($C_{\text{FP}} = 1$ unit): Developer spends 3 minutes reviewing clean code.
* Cost of False Negative ($C_{\text{FN}} = 5$ units): A bug escapes into production, causing outages and emergency hotfixes.

**Total Operational Risk Function:**
$$\mathcal{R}(\theta) = 1 \cdot FP(\theta) + 5 \cdot FN(\theta)$$
Standard classifiers default to $\theta = 0.50$. We performed an empirical threshold sweep across 81 steps from $\theta = 0.10$ to $\theta = 0.90$.

**Empirical Result:**
* The cost curve achieved its global minimum at **$\theta^* = 0.40$**.
* **Impact Comparison:**
  * **Unweighted Baseline ($\theta = 0.50$):** Total Cost = **1,746 units**, Defect Recall = **14.71%**, Escaped Bugs = **342**.
  * **Cost-Sensitive XGBoost ($\theta = 0.50$):** Total Cost = **1,147 units**, Defect Recall = **61.85%**, Escaped Bugs = **153**.
  * **Cost-Calibrated XGBoost ($\theta^* = 0.40$):** Total Cost = **1,088 units**, Defect Recall = **76.81%**, Escaped Bugs = **93**.
* **Quantifiable Value:** The calibrated threshold saved **37.69% of inspection costs** vs. baseline and reduced escaped bugs by **72.8%** (from 342 down to 93).

---

## Domain 11: Semantic Code NLP & Syntax Tokenization

### Q11.1: Why can't structural metrics alone detect security vulnerabilities like SQL Injection or RCE?
**Answer:**
Structural metrics only measure size and branching. A SQL injection vulnerability:
```python
def get_user(uid):
    return db.execute(f"SELECT * FROM users WHERE id = {uid}")
```
has $LOC = 2$, $v(g) = 1$, and Halstead effort $E \approx 40$. In tabular complexity models, this function looks like "clean, simple code".
Conversely, a hardened, secure function with parameter binding:
```python
def get_user(uid):
    return db.execute("SELECT * FROM users WHERE id = ?", (uid,))
```
has almost identical structural complexity ($LOC = 2, v(g) = 1$).
Therefore, structural complexity metrics are **blind to semantic syntax vulnerabilities**. They must be paired with semantic NLP code tokenization.

### Q11.2: How did you implement your custom code tokenizer, and what features were extracted?
**Answer:**
Standard NLP word tokenizers (like NLTK or SpaCy) split on whitespace and discard programming punctuation (`=`, `(`, `)`, `{`, `}`, `f'`). In programming languages, punctuation constitutes the core syntax.

We built a syntax-preserving regular expression tokenizer:
$$\verb|(?u)\b[a-zA-Z_][a-zA-Z0-9_]*\b| \mid == \mid != \mid <= \mid >= \mid += \mid -= \mid \dots$$
Features were extracted via **TF-IDF with n-gram range $(1, 2)$**:
$$\text{TF-IDF}(t, d, D) = \text{TF}(t, d) \times \ln\left( \frac{1 + |D|}{1 + |\{d \in D : t \in d\}|} \right) + 1$$
Bigrams capture critical syntactic sequences such as `('db', 'execute')`, `('shell', 'True')`, and `('pickle', 'loads')`.

### Q11.3: How did you prove your NLP model didn't just memorize the training snippets?
**Answer:**
We subjected the trained ensemble model to an unseen inference suite containing 6 production-grade functions written with variable names and syntax not present in the training set:
1. Dynamic SQL Query ($f$-string formatting): Model predicted **VULNERABLE (95.66% confidence)**.
2. Parameterized SQL Query (positional tuple): Model predicted **CLEAN (35.23% vulnerability confidence)**.
3. Arbitrary rule execution via dynamic `eval()`: Model predicted **VULNERABLE (59.85% confidence)**.
4. AST-hardened expression evaluator: Model predicted **CLEAN (2.71% vulnerability confidence)**.
5. Path traversal via arbitrary file concatenation: Model predicted **VULNERABLE (87.30% confidence)**.
6. Boundary-checked file reader (`os.path.abspath` prefix check): Model predicted **CLEAN (2.78% vulnerability confidence)**.

**Generalization Result:** **100% classification accuracy on unseen code**, with decisive probability margins separating safe and vulnerable implementations.

---

## Domain 12: Architectural Integration into Neuron Spatial IDE

### Q12.1: Where does this machine learning model live inside the Neuron codebase, and how does it interact with the frontend?
**Answer:**
The ML model is integrated into the live Neuron backend:
1. **Structural Complexity Engine (`backend/ml/analyzer.py`):**
   * Uses `tree-sitter` to parse Python, JavaScript, and TypeScript source files into Abstract Syntax Trees.
   * Computes McCabe complexity, Louvain modularity communities, and PageRank network centralities.
   * Feeds metrics into the trained XGBoost model to calculate the **Fragility & Blast Radius** of functions across the codebase.
   * Broadcasts real-time risk scores over WebSockets (`/ws`) to `frontend/src/components/canvas/PixiSpatialEngine.jsx`, rendering high-risk functions with pulsing red risk halos on the WebGPU canvas.
2. **Semantic Real-Time Scanner (`backend/services/ai_service.py`):**
   * Monitors active buffer modifications inside the embedded Monaco Editor.
   * Runs fast TF-IDF token vectorization to identify dangerous primitives (`eval`, raw shell invocations) before commit.
   * Injects AST call dependencies into the local LLM context window (Ollama Graph-RAG), enabling autonomous bug-fixing agent workflows.

---

## 🏆 Summary Checklist for Scoring Top Marks in the Viva
* [x] **Data Quality:** Explain 25% duplicates and 88 contradictory groups resolved by consensus.
* [x] **Skewness:** Explain power-law right-tail skewness and Robust Scaler median/IQR math.
* [x] **Dimensionality Reduction:** Explain PCA Scree plot (5 components = 90% variance), Kernel PCA (RBF kernel trick), and t-SNE Student-t tails.
* [x] **Unsupervised Anomaly Isolation:** Cite DBSCAN $\varepsilon=2.2, MinPts=5$ isolating 150 noise points with **1.85× higher defect density**.
* [x] **Regularization:** Explain L1 soft-thresholding corner geometry vs. L2 asymptotic weight shrinkage.
* [x] **The Accuracy Fallacy:** Prove why KNN / MLP 79% accuracy is useless (14.7% recall) on imbalanced data.
* [x] **Cost Optimization:** Prove how $\theta^* = 0.40$ reduces operational cost by **37.69%** and boosts defect recall to **76.81%** (5.22× improvement).
* [x] **Semantic NLP:** Explain syntax-preserving tokenization regex, bigram TF-IDF, and 100% generalization on unseen code snippets.
* [x] **IDE Integration:** Explain how `backend/ml/analyzer.py` pipes fragility scores to the WebGPU spatial canvas.
