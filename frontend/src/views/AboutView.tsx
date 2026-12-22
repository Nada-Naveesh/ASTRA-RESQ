import React from 'react';
import { ShieldCheck } from 'lucide-react';

export const AboutView: React.FC = () => (
  <div className="space-y-5 max-w-4xl">
    <div className="panel-card p-6 space-y-3 border-[#213a60]">
      <div className="text-[11px] font-mono uppercase tracking-wider text-sky-400">
        Adaptive Satellite-based Tactical Response &amp; Allocation
      </div>
      <h1 className="text-2xl font-bold text-white">About ASTRA-RESQ</h1>
      <p className="text-sm text-slate-300 leading-relaxed">
        <strong>An Uncertainty-Aware Satellite-to-Decision Framework for Adaptive Disaster Response Using Hybrid Quantum Optimization.</strong>
      </p>
      <p className="text-xs text-slate-400 leading-relaxed">
        ASTRA-RESQ is a decision-support prototype created to demonstrate how satellite flood monitoring, terrain &amp; road-network accessibility, uncertainty quantification, fairness-aware modeling, and hybrid quantum-classical optimization can work together when disaster conditions change rapidly.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="panel-card p-4 space-y-2">
        <h2 className="text-sm font-semibold text-rose-300">The Problem</h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          During floods across India, coordinators must deploy finite rescue boats, teams, medical units, and relief convoys while corridors submerge and demand shifts unexpectedly. Static spreadsheets quickly become outdated.
        </p>
      </div>
      <div className="panel-card p-4 space-y-2">
        <h2 className="text-sm font-semibold text-emerald-300">Who Benefits</h2>
        <ul className="text-xs text-slate-300 space-y-1 list-disc list-inside">
          <li>National, State &amp; District Disaster Management Authorities</li>
          <li>Emergency Response Coordinators (NDRF/SDRF exercises)</li>
          <li>Hospitals &amp; Medical Triage Planners</li>
          <li>Relief NGOs &amp; Disaster-Response Researchers</li>
        </ul>
      </div>
      <div className="panel-card p-4 space-y-2">
        <h2 className="text-sm font-semibold text-amber-300">Current Prototype Limitations</h2>
        <ul className="text-xs text-slate-300 space-y-1 list-disc list-inside">
          <li>No live Sentinel-1, ISRO Bhuvan, or official NDMA/SDMA connection.</li>
          <li>SAR imagery &amp; road networks in Demo Mode are controlled simulations.</li>
          <li>QAOA runs on noise-free Qiskit AerSimulator, not physical QPUs.</li>
          <li>Not a replacement for emergency services or field verification.</li>
        </ul>
      </div>
      <div className="panel-card p-4 space-y-2">
        <h2 className="text-sm font-semibold text-sky-300">Future Scope</h2>
        <ul className="text-xs text-slate-300 space-y-1 list-disc list-inside">
          <li>Live Copernicus Sentinel-1 GRD &amp; Overpass OSM ingestion adapters.</li>
          <li>Validated flood-segmentation U-Net/SAR foundation model with ground-truth IoU.</li>
          <li>Real-time field app reporting &amp; IBM Quantum hardware noise-mitigation trials.</li>
          <li>Multi-period rolling-horizon boat &amp; evacuation routing across additional Indian states.</li>
        </ul>
      </div>
    </div>

    <div className="panel-card p-5 bg-gradient-to-r from-[#0d192e] to-[#0a1a2c] border-sky-500/35 flex items-center gap-3">
      <ShieldCheck className="w-7 h-7 text-sky-400 shrink-0" />
      <p className="text-sm font-medium text-sky-100">
        “Turning disaster intelligence into better-informed decisions that can help save lives.”
      </p>
    </div>
  </div>
);
