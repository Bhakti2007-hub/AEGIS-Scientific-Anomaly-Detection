"""CSV and vector PDF analysis report generation using actual computed results."""

from __future__ import annotations

import csv
import io
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402

from reportlab.lib import colors  # noqa: E402
from reportlab.lib.pagesizes import A4  # noqa: E402
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet  # noqa: E402
from reportlab.lib.units import cm  # noqa: E402
from reportlab.platypus import (  # noqa: E402
    Image,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

# AEGIS palette adapted for high-contrast legible print PDF
COPPER_HEX = "#B8643B"
CITRON_HEX = "#7F8F26"
INK_HEX = "#171A19"
MUTED_HEX = "#4E5650"
PANEL_BG = "#F4F2EC"
BORDER_HEX = "#C7C3B8"


def build_csv_export(analysis: dict[str, Any], anomalies_only: bool = False) -> bytes:
    """Serialize analysis results (all rows or anomalies only) into UTF-8 CSV bytes."""
    buffer = io.StringIO()
    features: list[str] = analysis["features"]
    observations: list[dict[str, Any]] = analysis["observations"]
    if anomalies_only:
        observations = [o for o in observations if o["is_anomaly"]]

    all_extra_cols = []
    if observations:
        for key in observations[0]["values"].keys():
            if key not in features and key != analysis.get("time_column"):
                all_extra_cols.append(key)

    header = [
        "row_id",
        "original_index",
        "timestamp",
        "is_anomaly",
        "anomaly_score_normalized",
        "raw_score",
        "top_deviating_features",
        *features,
        *all_extra_cols,
    ]
    writer = csv.writer(buffer)
    writer.writerow(["# AEGIS Scientific Data Anomaly Intelligence Report"])
    writer.writerow(["# Analysis ID", analysis["analysis_id"]])
    writer.writerow(["# Dataset", analysis["dataset_name"]])
    writer.writerow(["# Provenance", "SYNTHETIC DEMONSTRATION DATA" if analysis["is_demo"] else "USER UPLOADED DATA"])
    writer.writerow(["# Algorithm", analysis["algorithm_label"]])
    writer.writerow(["# Generated At (UTC)", analysis["created_at"]])
    writer.writerow([])
    writer.writerow(header)

    for obs in observations:
        row = [
            obs["row_id"],
            obs["original_index"],
            obs.get("timestamp") or "",
            "ANOMALY" if obs["is_anomaly"] else "NORMAL",
            obs["anomaly_score"],
            obs["raw_score"],
            "; ".join(obs.get("top_deviating_features", [])),
            *[obs["numeric_values"].get(f, "") for f in features],
            *[obs["values"].get(c, "") if obs["values"].get(c) is not None else "" for c in all_extra_cols],
        ]
        writer.writerow(row)

    return buffer.getvalue().encode("utf-8")


def _render_score_histogram_png(analysis: dict[str, Any]) -> io.BytesIO:
    """Render normalized anomaly score distribution chart."""
    fig, ax = plt.subplots(figsize=(6.8, 2.5), dpi=180)
    fig.patch.set_facecolor("#FFFFFF")
    ax.set_facecolor("#FAF9F5")

    bins = analysis.get("score_histogram", [])
    x = np.arange(len(bins))
    normals = [b["normal_count"] for b in bins]
    anoms = [b["anomaly_count"] for b in bins]
    labels = [f"{b['bin_start']:.2f}" for b in bins]

    ax.bar(x, normals, width=0.82, color="#6A756C", alpha=0.82, label="Normal observations")
    ax.bar(x, anoms, bottom=normals, width=0.82, color=COPPER_HEX, alpha=0.95, label="Detected anomalies")

    step = max(1, len(labels) // 8)
    ax.set_xticks(x[::step])
    ax.set_xticklabels(labels[::step], fontsize=7, color=INK_HEX)
    ax.set_ylabel("Observations", fontsize=8, color=INK_HEX)
    ax.set_xlabel("Normalized Anomaly Score (higher = more anomalous)", fontsize=8, color=INK_HEX)
    ax.set_title("Anomaly Score Distribution", fontsize=9.5, fontweight="bold", color=INK_HEX, loc="left", pad=8)
    ax.grid(axis="y", color="#DFDDD5", linewidth=0.6)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.spines["left"].set_color(BORDER_HEX)
    ax.spines["bottom"].set_color(BORDER_HEX)
    ax.tick_params(axis="y", labelsize=7, colors=INK_HEX)
    ax.legend(frameon=False, fontsize=7.5, loc="upper right")

    fig.tight_layout()
    buf = io.BytesIO()
    fig.savefig(buf, format="png", bbox_inches="tight")
    plt.close(fig)
    buf.seek(0)
    return buf


def _render_scatter_png(analysis: dict[str, Any]) -> io.BytesIO:
    """Render scatter plot across top 2 features (or index vs feature if 1D)."""
    features = analysis["features"]
    obs = analysis["observations"]
    x_feat = features[0]
    y_feat = features[1] if len(features) > 1 else None

    fig, ax = plt.subplots(figsize=(6.8, 2.7), dpi=180)
    fig.patch.set_facecolor("#FFFFFF")
    ax.set_facecolor("#FAF9F5")

    norm_obs = [o for o in obs if not o["is_anomaly"]]
    anom_obs = [o for o in obs if o["is_anomaly"]]

    if y_feat:
        nx = [o["numeric_values"][x_feat] for o in norm_obs]
        ny = [o["numeric_values"][y_feat] for o in norm_obs]
        ax_x = [o["numeric_values"][x_feat] for o in anom_obs]
        ax_y = [o["numeric_values"][y_feat] for o in anom_obs]
        ax.set_xlabel(x_feat, fontsize=8, color=INK_HEX)
        ax.set_ylabel(y_feat, fontsize=8, color=INK_HEX)
        ax.set_title(f"Feature Projection: {x_feat} vs {y_feat}", fontsize=9.5, fontweight="bold", color=INK_HEX, loc="left", pad=8)
    else:
        nx = [o["row_id"] for o in norm_obs]
        ny = [o["numeric_values"][x_feat] for o in norm_obs]
        ax_x = [o["row_id"] for o in anom_obs]
        ax_y = [o["numeric_values"][x_feat] for o in anom_obs]
        ax.set_xlabel("Row Index", fontsize=8, color=INK_HEX)
        ax.set_ylabel(x_feat, fontsize=8, color=INK_HEX)
        ax.set_title(f"Univariate Signal: {x_feat}", fontsize=9.5, fontweight="bold", color=INK_HEX, loc="left", pad=8)

    ax.scatter(nx, ny, s=14, color="#6A756C", alpha=0.58, edgecolors="none", label=f"Normal ({len(norm_obs)})")
    ax.scatter(ax_x, ax_y, s=34, color=COPPER_HEX, alpha=0.95, marker="D", edgecolors=INK_HEX, linewidths=0.4, label=f"Anomalies ({len(anom_obs)})")

    ax.grid(color="#DFDDD5", linewidth=0.55)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.spines["left"].set_color(BORDER_HEX)
    ax.spines["bottom"].set_color(BORDER_HEX)
    ax.tick_params(labelsize=7, colors=INK_HEX)
    ax.legend(frameon=False, fontsize=7.5, loc="best")

    fig.tight_layout()
    buf = io.BytesIO()
    fig.savefig(buf, format="png", bbox_inches="tight")
    plt.close(fig)
    buf.seek(0)
    return buf


def build_pdf_report(analysis: dict[str, Any]) -> bytes:
    """Generate a structured, publication-grade PDF analysis report from real results."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=1.7 * cm,
        rightMargin=1.7 * cm,
        topMargin=1.6 * cm,
        bottomMargin=1.6 * cm,
        title=f"AEGIS Analysis Report — {analysis['analysis_id']}",
        author="AEGIS Scientific Data Anomaly Intelligence",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "AegisTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=19,
        textColor=colors.HexColor(INK_HEX),
        spaceAfter=4,
    )
    eyebrow_style = ParagraphStyle(
        "AegisEyebrow",
        parent=styles["Normal"],
        fontName="Courier-Bold",
        fontSize=8,
        textColor=colors.HexColor(COPPER_HEX),
        spaceAfter=4,
    )
    section_style = ParagraphStyle(
        "AegisSection",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=11.5,
        textColor=colors.HexColor(INK_HEX),
        spaceBefore=12,
        spaceAfter=5,
    )
    body_style = ParagraphStyle(
        "AegisBody",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.7,
        leading=12.5,
        textColor=colors.HexColor("#272C28"),
        spaceAfter=6,
    )
    note_style = ParagraphStyle(
        "AegisNote",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8,
        leading=11.2,
        textColor=colors.HexColor(MUTED_HEX),
        spaceAfter=4,
    )

    story: list[Any] = []
    provenance_label = "SYNTHETIC DEMONSTRATION DATASET" if analysis["is_demo"] else "USER-UPLOADED DATASET"
    summary = analysis["summary"]

    story.append(Paragraph("AEGIS // SCIENTIFIC DATA ANOMALY INTELLIGENCE", eyebrow_style))
    story.append(Paragraph("Anomaly Detection Analysis Report", title_style))
    story.append(
        Paragraph(
            f"Dataset: <b>{analysis['dataset_name']}</b> &nbsp;|&nbsp; "
            f"Provenance: <b>{provenance_label}</b> &nbsp;|&nbsp; "
            f"Analysis ID: <font face='Courier'>{analysis['analysis_id']}</font>",
            note_style,
        )
    )
    story.append(Paragraph(f"Generated (UTC): {analysis['created_at']} &nbsp;|&nbsp; Algorithm: {analysis['algorithm_label']}", note_style))
    story.append(Spacer(1, 8))

    # Executive Summary KPI Table
    kpi_data = [
        ["TOTAL OBSERVATIONS", "DETECTED ANOMALIES", "NORMAL OBSERVATIONS", "ANOMALY RATE", "EXECUTION TIME"],
        [
            f"{summary['total_observations']:,}",
            f"{summary['anomaly_count']:,}",
            f"{summary['normal_count']:,}",
            f"{summary['anomaly_pct']:.2f}%",
            f"{analysis['execution_time_ms']:.2f} ms",
        ],
    ]
    kpi_table = Table(kpi_data, colWidths=[3.52 * cm] * 5)
    kpi_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(INK_HEX)),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#F0EBDD")),
                ("FONTNAME", (0, 0), (-1, 0), "Courier-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 6.5),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor(PANEL_BG)),
                ("TEXTCOLOR", (1, 1), (1, 1), colors.HexColor(COPPER_HEX)),
                ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 1), (-1, 1), 13),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor(BORDER_HEX)),
            ]
        )
    )
    story.append(kpi_table)

    # Configuration & Preprocessing
    story.append(Paragraph("1. Analysis Configuration & Preprocessing", section_style))
    prep = analysis["preprocessing"]
    params_str = ", ".join(f"{k}={v}" for k, v in analysis["parameters"].items() if k != "note")
    config_rows = [
        ["Parameter", "Value"],
        ["Algorithm", analysis["algorithm_label"]],
        ["Hyperparameters", params_str],
        ["Selected Features", ", ".join(analysis["features"])],
        ["Time Column", analysis.get("time_column") or "None (row index ordering)"],
        ["Missing-Value Strategy", f"{prep['imputation_strategy']} (imputed: {prep['imputed_cells']}, dropped rows: {prep['dropped_rows']})"],
        ["Feature Scaling", "StandardScaler applied" if prep["standard_scaler_applied"] else "Unscaled raw feature values"],
        ["Ground-Truth Evaluation", f"Available ({analysis['label_column']})" if analysis.get("ground_truth_available") else "Not available (unsupervised run)"],
    ]
    cfg_table = Table(config_rows, colWidths=[5.0 * cm, 12.6 * cm])
    cfg_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#242A27")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#F0EBDD")),
                ("FONTNAME", (0, 0), (-1, 0), "Courier-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("FONTNAME", (0, 1), (0, -1), "Helvetica-Bold"),
                ("BACKGROUND", (0, 1), (-1, -1), colors.white),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor(PANEL_BG)]),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(BORDER_HEX)),
                ("TOPPADDING", (0, 0), (-1, -1), 4.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
            ]
        )
    )
    story.append(cfg_table)

    # Visualisations
    story.append(Paragraph("2. Computed Visualisations", section_style))
    hist_img = Image(_render_score_histogram_png(analysis), width=17.4 * cm, height=6.4 * cm)
    story.append(hist_img)
    story.append(Spacer(1, 6))
    scatter_img = Image(_render_scatter_png(analysis), width=17.4 * cm, height=6.9 * cm)
    story.append(scatter_img)

    # Page 2: Feature Summary & Anomalies
    story.append(PageBreak())
    story.append(Paragraph("3. Feature Summary Statistics", section_style))
    stat_rows = [["Feature", "Count", "Mean", "Std Dev", "Median", "IQR", "Min", "Max"]]
    for fs in analysis["feature_summary"]:
        stat_rows.append(
            [
                fs["column"],
                str(fs["count"]),
                f"{fs['mean']:.3f}",
                f"{fs['std']:.3f}",
                f"{fs['median']:.3f}",
                f"{fs['iqr']:.3f}",
                f"{fs['min']:.3f}",
                f"{fs['max']:.3f}",
            ]
        )
    stat_table = Table(stat_rows, colWidths=[4.2 * cm, 1.5 * cm, 2.0 * cm, 2.0 * cm, 2.0 * cm, 1.9 * cm, 2.0 * cm, 2.0 * cm])
    stat_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(INK_HEX)),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#F0EBDD")),
                ("FONTNAME", (0, 0), (-1, 0), "Courier-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 7.5),
                ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor(PANEL_BG)]),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(BORDER_HEX)),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(stat_table)

    # Top Detected Anomalies
    story.append(Paragraph("4. Top Detected Anomalies (Sorted by Score)", section_style))
    anomalies = analysis.get("anomalies", [])[:35]
    if anomalies:
        anom_rows = [["Row", "Timestamp", "Norm. Score", "Raw Score", "Top Deviating Features (Descriptive)"]]
        for a in anomalies:
            anom_rows.append(
                [
                    f"#{a['row_id']}",
                    (a.get("timestamp") or "—")[:20],
                    f"{a['anomaly_score']:.4f}",
                    f"{a['raw_score']:.4f}",
                    ", ".join(a.get("top_deviating_features", [])[:3]),
                ]
            )
        anom_table = Table(anom_rows, colWidths=[1.4 * cm, 3.8 * cm, 2.3 * cm, 2.3 * cm, 7.8 * cm])
        anom_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(COPPER_HEX)),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Courier-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 7.2),
                    ("ALIGN", (0, 0), (0, -1), "CENTER"),
                    ("ALIGN", (2, 0), (3, -1), "RIGHT"),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor(PANEL_BG)]),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(BORDER_HEX)),
                    ("TOPPADDING", (0, 0), (-1, -1), 3.6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 3.6),
                ]
            )
        )
        story.append(anom_table)
        if len(analysis.get("anomalies", [])) > 35:
            story.append(
                Paragraph(
                    f"Showing top 35 of {len(analysis['anomalies'])} detected anomalies. "
                    "Export the CSV report for the complete observation-level dataset.",
                    note_style,
                )
            )
    else:
        story.append(Paragraph("No anomalies were flagged under the selected parameters.", body_style))

    # Optional supervised metrics if ground truth exists
    if analysis.get("supervised_metrics"):
        sm = analysis["supervised_metrics"]
        story.append(Paragraph("5. Supervised Ground-Truth Evaluation", section_style))
        story.append(
            Paragraph(
                f"Label Column: <b>{sm['label_column']}</b> &nbsp;|&nbsp; "
                f"Accuracy: <b>{sm['accuracy']:.4f}</b> &nbsp;|&nbsp; "
                f"Precision: <b>{sm['precision']:.4f}</b> &nbsp;|&nbsp; "
                f"Recall: <b>{sm['recall']:.4f}</b> &nbsp;|&nbsp; "
                f"F1: <b>{sm['f1']:.4f}</b>",
                body_style,
            )
        )
        cm_d = sm["confusion_matrix"]
        story.append(Paragraph(f"Confusion Matrix — TP: {cm_d['tp']}, FP: {cm_d['fp']}, TN: {cm_d['tn']}, FN: {cm_d['fn']}", note_style))

    # Limitations & Interpretation
    story.append(Paragraph("Limitations & Interpretation Notes", section_style))
    story.append(Paragraph(analysis["score_direction_note"], body_style))
    story.append(Paragraph(analysis["explanation_disclaimer"], body_style))
    story.append(Paragraph(analysis["unsupervised_note"], body_style))
    if analysis["is_demo"]:
        story.append(
            Paragraph(
                "<b>Data Provenance Notice:</b> This report was generated on AEGIS's built-in SYNTHETIC scientific "
                "sensor dataset designed solely for demonstration and software verification.",
                note_style,
            )
        )

    doc.build(story)
    buf.seek(0)
    return buf.getvalue()
