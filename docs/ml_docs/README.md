# Neuron ML Subsystem: Submission Package
**Course Code:** CSE2032 Machine Learning (Credits: 3, 2-0-2)  
**Academic Year:** 2026-27 | Semester V  
**Project Title:** Automated Software Defect Prediction and Code Vulnerability Detection via Multi-Metric Machine Learning and NLP  

---

## 👥 Student Information & Team Members
| Name | Roll No. | Academic Contribution Scope |
| :--- | :--- | :--- |
| **Nimit Aryan** | 240556 | Pipeline Architecture, Empirical Quality Audit on NASA MDP JM1, Power-law Skewness Treatment, PCA & Kernel PCA (KPCA) Dimensionality Reduction. |
| **Natasha Yadav** | 240547 | Unsupervised Learning (K-Means, DBSCAN Density Estimation, BIRCH CF-Trees), Linear and Probabilistic Classifiers (Logistic Regression L1/L2, Gaussian Naive Bayes MLE). |
| **Neelesh Sachdeva** | 240550 | Non-Linear Classifiers (Decision Trees with Pruning, SVM RBF Kernel, KNN, Multi-Layer Perceptron ANN), Ensemble Modeling (Random Forest Bagging & Cost-Sensitive XGBoost). |
| **Sejal Patil** | 240516 | Cost-Matrix Loss Formulation, Asymmetric Decision Threshold Calibration ($\theta^*$), Syntax-Preserving NLP Vectorization, Live Real-World Inference Pipeline. |

---

## 📦 Package Contents
1. **`Neuron_ML_Anomaly_Detection.ipynb`**:
   The primary executable Jupyter Notebook containing all 19 cells (9 executed code cells + 10 markdown cells). All outputs, benchmark tables, and high-resolution visualization figures are embedded.
2. **`ML_Comprehensive_Project_Report.md`**:
   The formal 14-section final academic and technical project report formatted for the 40% end-semester project component, covering mathematical formulations, empirical leaderboards, and architectural integration.
3. **`ML_Pre_Submission_Report.md`**:
   The pre-submission project synopsis detailing problem formulation, dataset specifications, objectives, and evaluation metrics.
4. **`ML_Viva_Defense_Notes.md`**:
   A comprehensive oral defense guide featuring 35+ granular questions and answers covering theoretical derivations, empirical trade-offs, and viva voce questions.
5. **`run_full_pipeline.py`**:
   One-click pipeline execution script that runs the entire ML pipeline and regenerates the notebook from scratch in ~2.5 minutes.
6. **`nasa_jm1.csv`**:
   The NASA Metrics Data Program (MDP) JM1 flight software complexity dataset (10,880 records, 21 metrics + defects).
7. **`code_vulnerabilities.json`**:
   The curated 300-sample CodeXGLUE security benchmark (SQLi, RCE, Path Traversal, Insecure Deserialization).
8. **`build_notebook.py` / `generate_nb.py`**:
   Underlying notebook generation and automated execution scripts.
9. **`requirements.txt`**:
   Manifest of Python dependencies needed for local replication.

---

## 🚀 How to Run & Replicate

### Option A: Open the Pre-Executed Notebook
Simply open `Neuron_ML_Anomaly_Detection.ipynb` in:
* **JupyterLab / Jupyter Notebook:** `jupyter notebook Neuron_ML_Anomaly_Detection.ipynb`
* **VS Code:** Open directly with the Jupyter extension.
All tables, statistical confidence intervals, ROC/PR curves, and confusion matrices are pre-rendered.

### Option B: Run the Automated Full Pipeline from Scratch
1. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. Execute the full end-to-end pipeline:
   ```bash
   python run_full_pipeline.py
   ```
The script will perform data auditing, robust scaling, dimensionality reduction, unsupervised clustering, train and cross-validate all 9 supervised models, run the cost-matrix threshold optimization, evaluate the semantic code NLP ensemble, and test live inference on unseen software functions.
