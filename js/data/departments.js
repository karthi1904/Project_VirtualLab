/* ============================================================================
   CampusVLab — Department Registry (Modular Multi-Department Roadmap)
   Phase 1: Computer Science & Engineering (ACTIVE)
   Phase 2+: Plug in new department modules after guide approval
   ============================================================================ */
(function () {
  const { registerDepartment } = CampusVLab.Registry;

  registerDepartment({
    id: 'cs',
    code: 'CSE',
    name: 'Computer Science & Engineering',
    shortName: 'CS Lab',
    status: 'active',
    phase: 'Phase 1 · Live',
    color: 'linear-gradient(135deg, #2563eb, #0d9488)',
    icon: 'code',
    labCount: 6,
    description: 'Complete interactive CS laboratory suite featuring real-time Sorting/BST/Graph visualizers, an in-browser SQL engine, CPU Scheduling simulator, CIDR & OSI Network simulator, Digital Logic circuit builder, and Code Playground.',
    plannedModules: [
      'Data Structures & Algorithms',
      'Database Management Systems (SQL)',
      'Operating Systems & Scheduling',
      'Computer Networks & OSI',
      'Digital Logic & Gates',
      'Programming Playground'
    ]
  });

  registerDepartment({
    id: 'ece',
    code: 'ECE',
    name: 'Electronics & Communication',
    shortName: 'ECE Lab',
    status: 'planned',
    phase: 'Phase 2 · Planned',
    color: 'linear-gradient(135deg, #7c3aed, #db2777)',
    icon: 'chip',
    labCount: 5,
    description: 'Analog & digital circuit analysis, oscilloscope signal wave generator, microcontroller simulations, and modulation experiments.',
    plannedModules: [
      'RC/RLC Transient Response',
      'Op-Amp Inverting/Non-Inverting',
      'AM/FM Signal Modulation',
      '8085 Microprocessor Simulator',
      'PCB Timing Diagrams'
    ]
  });

  registerDepartment({
    id: 'physics',
    code: 'PHY',
    name: 'Engineering Physics',
    shortName: 'Physics Lab',
    status: 'planned',
    phase: 'Phase 2 · Planned',
    color: 'linear-gradient(135deg, #0284c7, #4f46e5)',
    icon: 'activity',
    labCount: 4,
    description: 'Optics, electromagnetism, pendulum harmonic motion, and semiconductor band-gap virtual apparatus.',
    plannedModules: [
      'Simple & Compound Pendulum',
      'Ohm’s Law & Wheatstone Bridge',
      'Laser Diffraction Grating',
      'Photoelectric Effect Apparatus'
    ]
  });

  registerDepartment({
    id: 'chemistry',
    code: 'CHM',
    name: 'Engineering Chemistry',
    shortName: 'Chemistry Lab',
    status: 'planned',
    phase: 'Phase 3 · Planned',
    color: 'linear-gradient(135deg, #059669, #0891b2)',
    icon: 'flask',
    labCount: 4,
    description: 'Safe virtual wet-lab simulations for titrations, pH colorimetric curves, conductivity tests, and reaction kinetics.',
    plannedModules: [
      'Acid–Base Titration Curve',
      'pH Meter & Buffer Solutions',
      'Colorimetry (Beer–Lambert Law)',
      'Water Hardness Analysis'
    ]
  });

  registerDepartment({
    id: 'mech',
    code: 'MEC',
    name: 'Mechanical Engineering',
    shortName: 'Mech Lab',
    status: 'planned',
    phase: 'Phase 3 · Planned',
    color: 'linear-gradient(135deg, #ea580c, #d97706)',
    icon: 'cpu',
    labCount: 4,
    description: 'Interactive thermodynamics cycles, beam bending stress diagrams, fluid flow Reynolds number lab, and kinematics.',
    plannedModules: [
      'Beam Deflection & Shear Force',
      'Carnot & Otto Cycle P-V Plot',
      'Venturimeter Fluid Flow',
      'Gear Train Kinematics'
    ]
  });

  registerDepartment({
    id: 'civil',
    code: 'CIV',
    name: 'Civil Engineering',
    shortName: 'Civil Lab',
    status: 'planned',
    phase: 'Phase 3 · Planned',
    color: 'linear-gradient(135deg, #475569, #0f172a)',
    icon: 'layers',
    labCount: 4,
    description: 'Structural truss analysis, soil sieve gradation curves, concrete mix ratio estimator, and surveying traverse tools.',
    plannedModules: [
      '2D Truss Load Analysis',
      'Concrete Mix Design Calculator',
      'Sieve Analysis Gradation Curve',
      'Theodolite Traverse Plotter'
    ]
  });
})();
