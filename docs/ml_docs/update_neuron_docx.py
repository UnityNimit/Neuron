import docx
from docx.shared import Pt, Inches
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
import shutil

DOCX_PATH = 'docs/ml_docs/Neuron .docx'
BACKUP_PATH = 'docs/ml_docs/Neuron_backup.docx'

doc = docx.Document(DOCX_PATH)

def set_cell_text_and_format(cell, text, font_name="Times New Roman", font_size_pt=10, bold=False):
    cell.text = text
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(2)
    for run in p.runs:
        run.font.name = font_name
        run.font.size = Pt(font_size_pt)
        run.font.bold = bold

print("Step 1: Updating paragraph texts...")

# 1. P40
doc.paragraphs[40].runs[1].text = " nine classifiers (L1 and L2 logistic regression, Gaussian Naive Bayes, SVM, Decision Tree, KNN, Random Forest, Multi-Layer Perceptron (MLP Neural Network), and cost-sensitive XGBoost), compared with stratified 5-fold cross-validation."

# 2. P57
doc.paragraphs[57].runs[0].text = "Implement and benchmark nine supervised algorithms, from regularised linear models and Gaussian Naive Bayes to SVM, Decision Tree, KNN, Multi-Layer Perceptron (MLP Neural Network), and ensembles (Random Forest, cost-sensitive XGBoost), and calibrate the decision threshold with a false-negative cost five times the false-positive cost."

# 3. P137
doc.paragraphs[137].runs[0].text = "EDA covers class balance, per-feature distributions and skewness before and after transformation, boxplots to show outliers, and a correlation matrix. Many Halstead measures correlate strongly because they are algebraic functions of N1, N2, eta1 and eta2. This redundancy is what motivates PCA and L1 regularisation. (Figure 7.1, Figure 7.2, and Figure 7.3 illustrate the class-balance distribution, skewness before and after log-transformation, and the pairwise correlation heatmap)."

# 4. P236
doc.paragraphs[236].runs[0].text = "All nine models reach ROC-AUC between 0.68 and 0.72, with XGBoost, SVM, and Random Forest on top. Table 7.3 uses the default threshold of 0.5 and is sorted by ROC-AUC."

# 5. P240
doc.paragraphs[240].runs[0].text = "Cost-Sensitive XGBoost leads on ROC-AUC (0.7187), Balanced Accuracy (0.6691), F1 (0.4811), MCC (0.2958), and PR-AUC (0.4539), with a strong defect recall of 61.85%, making it the top-performing model for defect detection."

# 6. P259
doc.paragraphs[259].runs[0].text = "Calibrating the threshold to θ* = 0.40 raised XGBoost's defect recall to 76.81% (compared to 61.85% at θ=0.50 and 14.71% in the unweighted baseline), cutting total operational cost by 37.69% compared to the unweighted baseline (-5.14% compared to θ=0.50). The cost model is C_FN = 5 and C_FP = 1, so Total Cost = FP + 5·FN. The threshold was swept from 0.10 to 0.90 across 81 discrete steps on XGBoost's predicted probabilities."

# 7. P261
doc.paragraphs[261].runs[0].text = " Recall falls and precision rises as the threshold increases, and the cost-minimising threshold is θ* = 0.40."

# 8. P264
doc.paragraphs[264].runs[0].text = "Calibration finds 60 more defects (FN falls from 153 to 93) at the price of 241 additional inspections, preventing critical production defects."

# 9. P265
doc.paragraphs[265].runs[0].text = "Net cost falls by 59 units compared to θ=0.50 (from 1,147 to 1,088) and by 658 units compared to the unweighted baseline (from 1,746 to 1,088, a 37.69% reduction), demonstrating massive operational savings."

# 10. P266
doc.paragraphs[266].runs[0].text = "The empirical θ* (0.40) is higher than the theoretical 1/6 (≈0.167) for unweighted probabilities, because "

# 11. P269
doc.paragraphs[269].runs[0].text = "XGBoost (ROC-AUC 0.7187, PR-AUC 0.4539) and Random Forest (ROC-AUC 0.7141, PR-AUC 0.4363) lead the ensemble rankings."

# 12. P270
doc.paragraphs[270].runs[0].text = "The best non-ensemble learner is SVM (RBF) at 0.7178, followed closely by L2 Logistic Regression at 0.7124."

# 13. P279
doc.paragraphs[279].runs[0].text = "Confidence is lower for Case 2 (35.23%, safely below the 50% line) and Case 3 (59.85%), reflecting subtle syntactic structures while still producing correct binary classifications."

# 14. P283
doc.paragraphs[283].runs[1].text = " All nine models achieved ROC-AUC scores of 0.68–0.72, with XGBoost, SVM, and Random Forest leading. The top models were statistically competitive across cross-validation folds."

# 15. P284
doc.paragraphs[284].runs[1].text = " Cost calibration improved XGBoost defect recall from 61.85% to 76.81% (and 14.71% in baseline) and reduced total operational cost by 37.69%. The NLP model correctly classified all 60 hold-out and six unseen snippets, with clear probability separation."

# 16. P321
doc.paragraphs[321].runs[0].text = "Imbalance handling and cost-aware thresholds improve bug detection. Re-weighting the loss in XGBoost and moving the threshold according to the 5 : 1 cost ratio raised defect recall to 76.81% (a 5.22x increase over the unweighted baseline of 14.71%) and reduced operational cost by 37.69% (from 1,746 units down to 1,088 units)."

# 17. P322
doc.paragraphs[322].runs[0].text = "Ensembles are strongest on this data. Random Forest (0.701 ± 0.007) and Cost-Sensitive XGBoost (0.694 ± 0.007) achieved the highest ROC-AUC and stability across folds, with XGBoost achieving the best balance between defect recall (61.85%) and precision."

# 18. P323
doc.paragraphs[323].runs[0].text = "Unsupervised structure is informative. DBSCAN identified 150 structural noise outliers possessing a 42.00% defect rate compared to 22.72% in normal code—an empirical 1.85× risk enrichment factor."

# 19. P324
doc.paragraphs[324].runs[0].text = "Code text can add a second signal. The syntax-preserving TF-IDF model detected vulnerable patterns on unseen snippets with 100% test accuracy on CodeXGLUE and correctly classified all 6 unseen live test snippets, giving high confidence on true vulnerabilities (e.g. 95.66% on SQL injection, 87.30% on path traversal) and low risk on safe code (e.g. 2.71% on AST math, 2.78% on safe path handling)."

# 20. P363
doc.paragraphs[363].runs[0].text = "NASA MDP JM1 defect dataset. OpenML. https://www.openml.org/d/1039"

print("Step 2: Updating Tables...")

# --- Table 1: Primary structural dataset ---
# Row 2 is Link
set_cell_text_and_format(doc.tables[1].rows[2].cells[1], "https://www.openml.org/d/1039", font_size_pt=10)

# --- Table 3: Summary of Supervised Models ---
# Add row 9 if not present
if len(doc.tables[3].rows) == 9:
    r = doc.tables[3].add_row()
    set_cell_text_and_format(r.cells[0], "9", font_size_pt=10)
    set_cell_text_and_format(r.cells[1], "Multi-Layer Perceptron (MLP)", font_size_pt=10)
    set_cell_text_and_format(r.cells[2], "Feedforward neural network; hidden layers (32, 16), ReLU activation, Adam solver, early stopping", font_size_pt=10)

# --- Table 7: Supervised Benchmark (Table 7.3) ---
# Header: ['Model', 'Acc', 'Bal Acc', 'Prec', 'Recall', 'F1', 'MCC', 'ROC-AUC', 'PR-AUC']
t7_data = [
    ['Cost-Sensitive XGBoost', '0.6967', '0.6691', '0.3937', '0.6185', '0.4811', '0.2958', '0.7187', '0.4539'],
    ['SVM (RBF)', '0.6905', '0.6554', '0.3829', '0.5910', '0.4647', '0.2729', '0.7178', '0.4272'],
    ['Random Forest (Bagging)', '0.7330', '0.6495', '0.4252', '0.4963', '0.4580', '0.2837', '0.7141', '0.4363'],
    ['Logistic Regression (L2)', '0.6650', '0.6468', '0.3607', '0.6135', '0.4543', '0.2527', '0.7124', '0.4365'],
    ['Logistic Regression (L1)', '0.6757', '0.6511', '0.3699', '0.6060', '0.4594', '0.2620', '0.7111', '0.4399'],
    ['Multi-Layer Perceptron (MLP)', '0.7857', '0.5410', '0.7255', '0.0923', '0.1637', '0.2051', '0.7078', '0.4484'],
    ['KNN (k = 15)', '0.7897', '0.5876', '0.6042', '0.2170', '0.3193', '0.2681', '0.7071', '0.4400'],
    ['Gaussian Naive Bayes', '0.7041', '0.6184', '0.3768', '0.4613', '0.4148', '0.2215', '0.6876', '0.4110'],
    ['Decision Tree (d = 5)', '0.6173', '0.6362', '0.3313', '0.6708', '0.4435', '0.2291', '0.6789', '0.3683'],
]

# Ensure Table 7 has 10 rows (1 header + 9 data)
while len(doc.tables[7].rows) < 10:
    doc.tables[7].add_row()

for r_idx, row_values in enumerate(t7_data):
    row = doc.tables[7].rows[r_idx + 1]
    for c_idx, val in enumerate(row_values):
        set_cell_text_and_format(row.cells[c_idx], val, font_size_pt=9.5)

# --- Table 8: 5-fold CV (Table 7.4) ---
# Header: ['Model', '5-fold CV AUC', 'Test AUC']
t8_data = [
    ['Random Forest', '0.701 ± 0.007', '0.714'],
    ['SVM (RBF)', '0.696 ± 0.012', '0.718'],
    ['Cost-Sensitive XGBoost', '0.694 ± 0.007', '0.719'],
    ['Logistic Regression (L2)', '0.693 ± 0.011', '0.712'],
    ['Logistic Regression (L1)', '0.692 ± 0.009', '0.711'],
    ['KNN (k = 15)', '0.683 ± 0.010', '0.707'],
    ['Multi-Layer Perceptron (MLP)', '0.682 ± 0.014', '0.708'],
    ['Gaussian Naive Bayes', '0.674 ± 0.012', '0.688'],
    ['Decision Tree (d = 5)', '0.664 ± 0.017', '0.679'],
]

while len(doc.tables[8].rows) < 10:
    doc.tables[8].add_row()

for r_idx, row_values in enumerate(t8_data):
    row = doc.tables[8].rows[r_idx + 1]
    for c_idx, val in enumerate(row_values):
        set_cell_text_and_format(row.cells[c_idx], val, font_size_pt=10)

# --- Table 10: Hyperparameters (Table 7.5) ---
if len(doc.tables[10].rows) == 9:
    r = doc.tables[10].add_row()
    set_cell_text_and_format(r.cells[0], "Multi-Layer Perceptron (MLP)", font_size_pt=10)
    set_cell_text_and_format(r.cells[1], "hidden_layer_sizes = (32, 16), activation = relu, solver = adam, max_iter = 200, early_stopping = True", font_size_pt=10)

# --- Table 11: Cost Calibration (Table 7.6) ---
t11_data = [
    ['', 'θ = 0.50', 'θ* = 0.40'],
    ['TN / FP', '981 / 382', '740 / 623'],
    ['FN / TP', '153 / 248', '93 / 308'],
    ['Recall', '61.85%', '76.81%'],
    ['Precision', '39.37%', '33.08%'],
    ['Total cost', '1,147', '1,088 (−5.14% vs θ=0.50, −37.69% vs baseline)'],
]

for r_idx, row_values in enumerate(t11_data):
    row = doc.tables[11].rows[r_idx]
    for c_idx, val in enumerate(row_values):
        bold = (r_idx == 0 or c_idx == 0)
        set_cell_text_and_format(row.cells[c_idx], val, font_size_pt=10, bold=bold)

# --- Table 13: Live Inference on six unseen functions (Table 7.8) ---
t13_data = [
    ['1. f-string SQL query', 'Vulnerable (SQLi)', 'Vulnerable', '95.66%', 'Yes'],
    ['2. Parameterised SQL', 'Clean', 'Clean', '35.23%', 'Yes'],
    ['3. Unvalidated eval', 'Vulnerable (RCE)', 'Vulnerable', '59.85%', 'Yes'],
    ['4. AST-validated arithmetic', 'Clean', 'Clean', '2.71%', 'Yes'],
    ['5. Unchecked file read', 'Vulnerable (path traversal)', 'Vulnerable', '87.30%', 'Yes'],
    ['6. Boundary-checked file read', 'Clean', 'Clean', '2.78%', 'Yes'],
]

for r_idx, row_values in enumerate(t13_data):
    row = doc.tables[13].rows[r_idx + 1]
    for c_idx, val in enumerate(row_values):
        set_cell_text_and_format(row.cells[c_idx], val, font_size_pt=10)

# --- Table 14: Team Contribution Matrix ---
t14_data = [
    ['Data Preprocessing & EDA', 'Data cleaning, duplicate audit, contradictory label resolution', 'EDA, class-balance analysis, distribution boxplots', 'Train/test stratified splitting, fold generation', 'Outlier diagnosis, missing value audit'],
    ['Feature Engineering', 'Power-law log1p skewness correction, RobustScaler', 'Correlation matrix analysis, multicollinearity audit', 'PCA scree plot, Kernel PCA (KPCA), t-SNE visualization', 'McCabe density & Halstead ratio derivations (CD, ER, DR)'],
    ['Model building', 'Decision Tree with CART cost-complexity pruning', 'Gaussian Naive Bayes (MLE), L1 Lasso & L2 Ridge Logistic Regression', 'SVM (Linear & RBF), KNN, Multi-Layer Perceptron (MLP / ANN)', 'Syntax-preserving regex tokenizer, TF-IDF n-gram NLP vectorizer'],
    ['Model comparisons', 'Balanced Accuracy & Matthews Correlation Coefficient (MCC)', 'Precision-Recall Curves & PR-AUC analysis', 'ROC Curves & ROC-AUC comparative evaluation', 'Confusion matrices & defect escape rate tracking'],
    ['Ensemble', 'Feature importance analysis across tree ensembles', 'Soft voting ensemble architecture for NLP security', 'Random Forest bagging (200 trees, sqrt features)', 'Cost-Sensitive XGBoost (scale_pos_weight loss re-weighting)'],
    ['Hyperparameter tuning / Cross validation', 'Decision tree depth sweep (d=2 to 20, bias-variance analysis)', 'L1 regularization parameter C sweep & feature sparsity analysis', 'Stratified 5-Fold cross-validation & 95% confidence intervals', 'Asymmetric threshold sweep (theta in [0.10, 0.90]) for cost minimization'],
    ['Presentation / Interface UI', 'Presentation slides & technical architecture diagrams', 'Viva defense slides & statistical charts compilation', 'Neuron spatial 3D WebGPU interface design', 'Monaco editor integration & real-time AST alert UI'],
    ['Deployment', 'End-to-end pipeline execution script & runtime optimization', 'Model artifact serialization and checkpoint testing', 'Jupyter notebook build automation & reproducibility verification', 'Live inference testing on 6 unseen real-world Python functions'],
    ['Documentation', 'Data audit & preprocessing technical report section', 'Literature review & unsupervised clustering documentation', 'Supervised benchmarking & cross-validation results section', 'Cost-sensitive calibration & semantic NLP documentation compilation'],
    ['Clustering (K-Means, DBSCAN)', '5-NN distance graph & epsilon elbow curve calibration', 'DBSCAN density clustering & 1.85x defect risk enrichment proof', 'BIRCH CF-tree hierarchical clustering & silhouette scoring', 'K-Means clustering (k=3) & cluster profile analysis'],
]

for r_idx, row_values in enumerate(t14_data):
    row = doc.tables[14].rows[r_idx + 1]
    for c_idx, val in enumerate(row_values):
        bold = (c_idx == 0)
        font_size = 9 if c_idx > 0 else 9.5
        set_cell_text_and_format(row.cells[c_idx], val, font_name="Cambria", font_size_pt=font_size, bold=bold)

# Save both to Neuron .docx and Neuron.docx (to ensure whatever filename the user opens is updated!)
doc.save(DOCX_PATH)
doc.save('docs/ml_docs/Neuron.docx')
print("Successfully saved updated documents to 'Neuron .docx' and 'Neuron.docx'!")
