import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { Download, FileImage } from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { ALGO_COLORS } from '../algorithms';

export default function ExportPanel({ results, activeAlgos, config }) {
  const reportRef = useRef(null);

  const exportPDF = async () => {
    const algos = Object.keys(results).filter(a => activeAlgos.has(a));
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    // Title
    pdf.setFillColor(5, 8, 17);
    pdf.rect(0, 0, 210, 297, 'F');
    pdf.setTextColor(0, 245, 255);
    pdf.setFontSize(20);
    pdf.setFont('helvetica', 'bold');
    pdf.text('DiskOS – Disk Scheduling Report', 14, 20);

    // Config
    pdf.setTextColor(148, 163, 184);
    pdf.setFontSize(10);
    pdf.setFont('helvetica', 'normal');
    pdf.text(`Requests: ${config.requests.join(', ')}`, 14, 32);
    pdf.text(`Head: ${config.head}  |  Max Track: ${config.maxTrack}  |  Direction: ${config.direction}`, 14, 39);

    let y = 52;
    algos.forEach((algo, i) => {
      const { totalMovement, steps, order } = results[algo];
      if (y > 250) { pdf.addPage(); pdf.setFillColor(5, 8, 17); pdf.rect(0, 0, 210, 297, 'F'); y = 20; }

      // Algo header
      pdf.setFontSize(13);
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(255, 255, 255);
      pdf.text(`${i + 1}. ${algo}`, 14, y);
      pdf.setFontSize(9);
      pdf.setTextColor(148, 163, 184);
      pdf.text(`Total Head Movement: ${totalMovement} cylinders | Steps: ${steps.length}`, 14, y + 6);
      pdf.text(`Order: ${order.join(' → ')}`, 14, y + 12);
      y += 20;

      // Table
      pdf.setFontSize(8);
      pdf.setTextColor(100, 116, 139);
      ['Step', 'From', 'To', 'Seek'].forEach((h, col) => {
        pdf.text(h, 14 + col * 35, y);
      });
      y += 5;
      pdf.setTextColor(220, 220, 220);
      steps.slice(0, 20).forEach((step, si) => {
        pdf.text(String(si + 1), 14, y + si * 5);
        pdf.text(String(step.from), 49, y + si * 5);
        pdf.text(String(step.to), 84, y + si * 5);
        pdf.text(`+${step.diff}`, 119, y + si * 5);
      });
      if (steps.length > 20) {
        pdf.setTextColor(100, 116, 139);
        pdf.text(`... and ${steps.length - 20} more steps`, 14, y + 20 * 5);
      }
      y += Math.min(steps.length, 20) * 5 + 16;
    });

    pdf.save('DiskOS_Report.pdf');
  };

  const exportImage = async () => {
    // We take a screenshot of the full results area
    const el = document.getElementById('results-root');
    if (!el) return;
    const canvas = await html2canvas(el, {
      backgroundColor: '#050811',
      scale: 1.5,
      useCORS: true,
    });
    const link = document.createElement('a');
    link.download = 'DiskOS_Simulation.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="flex gap-3">
      <motion.button
        id="btn-export-pdf"
        whileTap={{ scale: 0.96 }}
        onClick={exportPDF}
        className="neon-btn btn-purple flex items-center gap-2 py-2 px-4 text-xs"
      >
        <Download size={13} />
        Export PDF
      </motion.button>
      <motion.button
        id="btn-export-img"
        whileTap={{ scale: 0.96 }}
        onClick={exportImage}
        className="neon-btn btn-cyan flex items-center gap-2 py-2 px-4 text-xs"
      >
        <FileImage size={13} />
        Save Image
      </motion.button>
    </div>
  );
}
