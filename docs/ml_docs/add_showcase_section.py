import docx
from docx.shared import Pt, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH

def add_showcase_to_doc(file_path):
    doc = docx.Document(file_path)

    # Check if 7.11 is already added
    if any('7.11' in p.text for p in doc.paragraphs):
        print(f"7.11 already present in {file_path}. Skipping.")
        return

    # Find where Section 8 begins
    idx_sec8 = None
    for i, p in enumerate(doc.paragraphs):
        if '8. Team Responsibility' in p.text:
            idx_sec8 = i
            break

    if idx_sec8 is None:
        print("Could not find Section 8 heading!")
        return

    # Target paragraph before which we insert
    p_target = doc.paragraphs[idx_sec8]

    # Helper function to insert formatted paragraph
    def insert_p(text, font_name="Times New Roman", size_pt=11, bold=False, italic=False, space_before=3, space_after=4, align=WD_ALIGN_PARAGRAPH.LEFT):
        p = p_target.insert_paragraph_before()
        p.alignment = align
        p.paragraph_format.space_before = Pt(space_before)
        p.paragraph_format.space_after = Pt(space_after)
        if text:
            run = p.add_run(text)
            run.font.name = font_name
            run.font.size = Pt(size_pt)
            run.font.bold = bold
            run.font.italic = italic
        return p

    def insert_img(img_path, width_in=5.8, caption=None):
        p_img = p_target.insert_paragraph_before()
        p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_img.paragraph_format.space_before = Pt(8)
        p_img.paragraph_format.space_after = Pt(4)
        run_img = p_img.add_run()
        run_img.add_picture(img_path, width=Inches(width_in))
        
        if caption:
            p_cap = p_target.insert_paragraph_before()
            p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_cap.paragraph_format.space_before = Pt(2)
            p_cap.paragraph_format.space_after = Pt(8)
            run_cap = p_cap.add_run(caption)
            run_cap.font.name = "Times New Roman"
            run_cap.font.size = Pt(9.5)
            run_cap.font.italic = True
            run_cap.font.bold = True

    # 1. Section Heading
    insert_p("7.11 System Implementation & Application Showcase: Neuron Spatial IDE & VS Code Extension", 
             font_name="Cambria", size_pt=13, bold=True, space_before=16, space_after=6)

    # 2. Intro narrative
    insert_p("To bridge machine learning research with real-world software engineering workflows, we deployed our trained models into a complete, production-grade development environment: Neuron: The Spatial IDE and its official companion VS Code Marketplace Extension. The application enables developers to visualize codebase architecture as an interactive topological graph while receiving real-time structural defect warnings and syntax-level vulnerability alerts.")

    # 3. Subsection 1
    insert_p("7.11.1 Neuron Spatial IDE: 3D/2D Codebase Topology & Anomaly Visualizer", 
             font_name="Times New Roman", size_pt=11.5, bold=True, space_before=10, space_after=4)

    insert_p("Neuron models the entire project repository as a dynamic celestial universe. Directories are clustered into luminous star systems, files are rendered as orbiting celestial bodies, and functions and classes become interconnected nodes linked by live gravitational dependencies and import conduits.")

    # Insert Image 1: Spatial Map
    insert_img('docs/ml_docs/ide_spatial_map.png', width_in=5.9, 
               caption="Figure 7.11: Neuron Spatial IDE — Interactive 3D/2D Codebase Topology and Structural Defect Risk Visualization.")

    insert_p("Real-Time Structural Intelligence Pipeline:\n"
             "1. Dynamic AST Metric Extraction: As a repository is opened, Tree-sitter parses the source files and computes all 21 McCabe and Halstead complexity metrics on the fly.\n"
             "2. Cost-Sensitive Defect Scoring: The extracted metric vector is streamed to our trained Cost-Sensitive XGBoost classifier (operating at θ* = 0.40).\n"
             "3. Celestial Risk Halos: Modules identified as high-risk or structurally anomalous are dynamically illuminated with glowing amber and red halos on the WebGPU canvas, guiding developers directly to fragile modules during architecture reviews.")

    # 4. Subsection 2
    insert_p("7.11.2 Split-View Monaco Editor & Real-Time Syntax NLP HUD", 
             font_name="Times New Roman", size_pt=11.5, bold=True, space_before=10, space_after=4)

    insert_p("Neuron incorporates a split-screen interface integrating Microsoft's Monaco Code Editor directly beside the spatial code map, allowing developers to inspect code and architecture simultaneously.")

    # Insert Image 2: Monaco Split View
    insert_img('docs/ml_docs/ide_monaco_split.png', width_in=5.9, 
               caption="Figure 7.12: Neuron Split-View Interface — Monaco Code Editor with Real-Time Abstract Syntax Tree & Semantic Vulnerability HUD.")

    insert_p("Real-Time Semantic Security Pipeline:\n"
             "1. Keystroke Tokenization: Active editor keystrokes are captured and tokenized via our custom syntax-preserving regular expression without stripping code punctuation (==, !=, (), f'{}).\n"
             "2. Sub-Millisecond CPU Inference: Bigrams are transformed into TF-IDF vectors and evaluated by our soft voting ensemble (SGD Log-Loss + Random Forest) in under 5 milliseconds on a standard CPU.\n"
             "3. Instant Security Warning: When vulnerable patterns (such as dynamic SQL string concatenation, unvalidated eval() invocations, or path traversal) are detected, an immediate visual HUD alert highlights the vulnerable line, preventing security flaws prior to commit.")

    # 5. Subsection 3
    insert_p("7.11.3 Published VS Code Marketplace Extension", 
             font_name="Times New Roman", size_pt=11.5, bold=True, space_before=10, space_after=4)

    insert_p("To make our spatial intelligence accessible across existing professional developer toolchains, we packaged the spatial engine into an official Visual Studio Code extension published on the Microsoft Visual Studio Marketplace:\n"
             "• Extension Name: Neuron Spatial Map\n"
             "• Marketplace ID: NimitAryan.neuron-spatial-map\n"
             "• Marketplace URL: https://marketplace.visualstudio.com/items?itemName=NimitAryan.neuron-spatial-map\n"
             "• Core Features: One-click spatial map launch beside any active editor tab, WebGPU hardware-accelerated rendering, AST node inspection, and bidirectional cursor-to-node synchronization.\n"
             "• Cloud Web Platform: https://neuron-website-ruby.vercel.app/\n"
             "• Project Repository: https://github.com/UnityNimit/Neuron")

    # Add a clean paragraph break before Section 8
    insert_p("", space_before=8, space_after=8)

    doc.save(file_path)
    print(f"Successfully added 7.11 Showcase with screenshots to {file_path}")

add_showcase_to_doc('docs/ml_docs/Neuron.docx')
add_showcase_to_doc('docs/ml_docs/Neuron .docx')
