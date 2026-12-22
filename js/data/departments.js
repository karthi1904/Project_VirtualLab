/* ============================================================================
   CampusVLab — Department / Class Registry
   Only BSc CS (I, II, III) and MSc CS (I, II)
   ============================================================================ */
(function () {
  const { registerDepartment } = CampusVLab.Registry;

  const CLASSES = [
    {
      id: 'bsc-cs-1',
      code: 'BSc CS I',
      name: 'BSc CS I',
      fullName: 'B.Sc. Computer Science — I Year',
      status: 'active',
      labCount: 6,
      color: '#A0D2EB',
      description: 'Foundational labs: Programming (C/Python/Java/HTML), Digital Logic, and DSA basics.'
    },
    {
      id: 'bsc-cs-2',
      code: 'BSc CS II',
      name: 'BSc CS II',
      fullName: 'B.Sc. Computer Science — II Year',
      status: 'active',
      labCount: 6,
      color: '#D0BDF4',
      description: 'Core labs: Data Structures & Algorithms, DBMS SQL, and Object-Oriented Programming.'
    },
    {
      id: 'bsc-cs-3',
      code: 'BSc CS III',
      name: 'BSc CS III',
      fullName: 'B.Sc. Computer Science — III Year',
      status: 'active',
      labCount: 6,
      color: '#8458B3',
      description: 'Advanced labs: Operating Systems Scheduling, Computer Networks, and Web/SQL projects.'
    },
    {
      id: 'msc-cs-1',
      code: 'MSc CS I',
      name: 'MSc CS I',
      fullName: 'M.Sc. Computer Science — I Year',
      status: 'active',
      labCount: 6,
      color: '#494D5F',
      description: 'PG core labs: Advanced Algorithms, Relational DBMS, and Systems Programming.'
    },
    {
      id: 'msc-cs-2',
      code: 'MSc CS II',
      name: 'MSc CS II',
      fullName: 'M.Sc. Computer Science — II Year',
      status: 'active',
      labCount: 6,
      color: '#8458B3',
      description: 'PG specialization labs: Network Analysis, Multi-Language Coding & Lab Record Verification.'
    }
  ];

  // Register class list + alias 'cs' labs cleanly
  CLASSES.forEach(c => registerDepartment(c));
})();
