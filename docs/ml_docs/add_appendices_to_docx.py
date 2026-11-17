import docx
from docx.shared import Pt, Inches

def update_appendices(file_path):
    doc = docx.Document(file_path)
    
    # Check if Appendices is already present at the end
    has_appendix = any('Appendix A:' in p.text for p in doc.paragraphs)
    if has_appendix:
        print(f"{file_path} already has Appendix A. Skipping duplicate addition.")
        return

    # Add page break or spacing before Appendices
    p_break = doc.add_paragraph()
    p_break.paragraph_format.space_before = Pt(18)
    
    # Main Heading: Appendices
    p_head = doc.add_paragraph()
    p_head.paragraph_format.space_before = Pt(16)
    p_head.paragraph_format.space_after = Pt(8)
    run_head = p_head.add_run("Appendices")
    run_head.font.name = "Times New Roman"
    run_head.font.size = Pt(14)
    run_head.font.bold = True

    # --- Appendix A ---
    p_a = doc.add_paragraph()
    p_a.paragraph_format.space_before = Pt(12)
    p_a.paragraph_format.space_after = Pt(4)
    run_a = p_a.add_run("Appendix A: Project Links & Demonstration Resources")
    run_a.font.name = "Times New Roman"
    run_a.font.size = Pt(12)
    run_a.font.bold = True

    links = [
        ("Presentation Slides (PPT): ", 
         "https://docs.google.com/presentation/d/19wQN5yiJyLocT1wPSj0wMAzx7LCD4SwwA35BSa_4HqU/edit?usp=sharing\n"
         "Contains the end-semester project defense slide deck, pipeline architecture diagrams, 5-fold cross-validation graphs, threshold optimization curves, and live code vulnerability test cases."),
        
        ("GitHub Repository: ", 
         "https://github.com/UnityNimit/Neuron\n"
         "Houses the complete source code of the project, including the Python ML subsystem (Jupyter notebook, model pipeline, data cleaning scripts), Tree-sitter AST extraction backend, and WebGPU 3D spatial interface."),
        
        ("Live Web Application: ", 
         "https://neuron-website-ruby.vercel.app/\n"
         "Interactive deployment showcasing the codebase intelligence platform, project overview, technical architecture, and system capabilities."),
        
        ("VS Code Marketplace Extension: ", 
         "https://marketplace.visualstudio.com/items?itemName=NimitAryan.neuron-spatial-map\n"
         "Published production extension for Visual Studio Code providing real-time 3D code intelligence, dependency mapping, and syntax-level vulnerability alerts inside the editor.")
    ]

    for title, desc in links:
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(3)
        p.paragraph_format.space_after = Pt(5)
        p.paragraph_format.left_indent = Inches(0.2)
        
        r_bullet = p.add_run("• ")
        r_bullet.font.name = "Times New Roman"
        r_bullet.font.size = Pt(11)
        r_bullet.font.bold = True
        
        r_title = p.add_run(title)
        r_title.font.name = "Times New Roman"
        r_title.font.size = Pt(11)
        r_title.font.bold = True
        
        r_desc = p.add_run(desc)
        r_desc.font.name = "Times New Roman"
        r_desc.font.size = Pt(10.5)

    # --- Appendix B ---
    p_b = doc.add_paragraph()
    p_b.paragraph_format.space_before = Pt(12)
    p_b.paragraph_format.space_after = Pt(4)
    run_b = p_b.add_run("Appendix B: Mathematical Formulations & Cost Optimization")
    run_b.font.name = "Times New Roman"
    run_b.font.size = Pt(12)
    run_b.font.bold = True

    math_items = [
        ("McCabe Cyclomatic Complexity: ", "v(G) = E - N + 2P, where E is edges, N is nodes, and P is connected components."),
        ("Halstead Program Volume: ", "V = (N1 + N2) · log2(eta1 + eta2), measuring program size in information bits."),
        ("Halstead Programming Effort: ", "E = D · V = ((eta1 / 2) · (N2 / eta2)) · V, estimating mental effort required to implement the module."),
        ("Matthews Correlation Coefficient (MCC): ", "MCC = (TP·TN - FP·FN) / sqrt((TP+FP)(TP+FN)(TN+FP)(TN+FN)), providing a balanced metric immune to class skew."),
        ("Asymmetric Operational Cost Function: ", "Cost(theta) = 1·FP(theta) + 5·FN(theta), penalizing missed production bugs (FN) 5x more heavily than inspection false alarms (FP). Optimal threshold is theta* = 0.40, achieving a 37.69% total cost reduction.")
    ]

    for title, desc in math_items:
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(3)
        p.paragraph_format.space_after = Pt(5)
        p.paragraph_format.left_indent = Inches(0.2)
        
        r_bullet = p.add_run("• ")
        r_bullet.font.name = "Times New Roman"
        r_bullet.font.size = Pt(11)
        r_bullet.font.bold = True
        
        r_title = p.add_run(title)
        r_title.font.name = "Times New Roman"
        r_title.font.size = Pt(11)
        r_title.font.bold = True
        
        r_desc = p.add_run(desc)
        r_desc.font.name = "Times New Roman"
        r_desc.font.size = Pt(10.5)

    # --- Appendix C ---
    p_c = doc.add_paragraph()
    p_c.paragraph_format.space_before = Pt(12)
    p_c.paragraph_format.space_after = Pt(4)
    run_c = p_c.add_run("Appendix C: Code Execution Environment & Reproducibility")
    run_c.font.name = "Times New Roman"
    run_c.font.size = Pt(12)
    run_c.font.bold = True

    env_items = [
        ("Interactive Notebook: ", "Neuron_ML_Anomaly_Detection.ipynb (19 cells executed end-to-end with full outputs and visualizations)."),
        ("Automated Runner: ", "run_full_pipeline.py (synchronous execution of data audit, 9 models, 5-fold cross-validation, and live inference in 165.4 seconds)."),
        ("Key Dependencies: ", "Python 3.11, scikit-learn 1.3+, xgboost 3.2.0, pandas 2.1+, numpy 1.26+, matplotlib 3.8+, seaborn 0.13+.")
    ]

    for title, desc in env_items:
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(3)
        p.paragraph_format.space_after = Pt(5)
        p.paragraph_format.left_indent = Inches(0.2)
        
        r_bullet = p.add_run("• ")
        r_bullet.font.name = "Times New Roman"
        r_bullet.font.size = Pt(11)
        r_bullet.font.bold = True
        
        r_title = p.add_run(title)
        r_title.font.name = "Times New Roman"
        r_title.font.size = Pt(11)
        r_title.font.bold = True
        
        r_desc = p.add_run(desc)
        r_desc.font.name = "Times New Roman"
        r_desc.font.size = Pt(10.5)

    doc.save(file_path)
    print(f"Successfully added Appendices to {file_path}")

update_appendices('docs/ml_docs/Neuron.docx')
update_appendices('docs/ml_docs/Neuron .docx')
