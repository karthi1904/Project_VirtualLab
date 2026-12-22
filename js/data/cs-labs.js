/* ============================================================================
   CampusVLab — Computer Science Lab Curriculum Metadata (6 Complete Labs)
   ============================================================================ */
(function () {
  const { registerLab } = CampusVLab.Registry;

  registerLab({
    id: 'dsa',
    departmentId: 'cs',
    code: 'CS301-LAB',
    title: 'Data Structures & Algorithms Lab',
    shortTitle: 'DSA & Algorithms',
    semester: 'Sem 3',
    duration: '45 mins',
    difficulty: 'Intermediate',
    icon: 'bars',
    color: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
    description: 'Visualize sorting algorithms step-by-step with comparisons & pseudocode tracing, plus interactive Binary Search Tree (BST) and Graph BFS/DFS traversal.',
    aim: 'To implement, trace, and empirically compare classic sorting algorithms, Binary Search Tree operations, and Graph traversal strategies (BFS & DFS).',
    objectives: [
      'Observe how comparisons and swaps scale across Bubble, Selection, Insertion, Merge, and Quick Sort.',
      'Correlate pseudocode execution lines with live array mutations.',
      'Verify BST invariants (left < root < right) and Inorder/Preorder/Postorder traversal sequences.',
      'Contrast Breadth-First Search (queue) against Depth-First Search (stack/recursion) on a sample graph.'
    ],
    theory: [
      {
        heading: 'Algorithmic Time & Space Complexity',
        body: 'Algorithm efficiency is measured using asymptotic notation (Big-O). Comparison-based quadratic sorts (Bubble, Selection, Insertion) perform well on small or nearly sorted inputs, while divide-and-conquer algorithms (Merge Sort, Quick Sort) achieve O(n log n) average-case performance.'
      },
      {
        heading: 'Complexity Reference Table',
        table: {
          headers: ['Algorithm', 'Best Case', 'Average Case', 'Worst Case', 'Space', 'Stable'],
          rows: [
            ['Bubble Sort', 'O(n)', 'O(n²)', 'O(n²)', 'O(1)', 'Yes'],
            ['Selection Sort', 'O(n²)', 'O(n²)', 'O(n²)', 'O(1)', 'No'],
            ['Insertion Sort', 'O(n)', 'O(n²)', 'O(n²)', 'O(1)', 'Yes'],
            ['Merge Sort', 'O(n log n)', 'O(n log n)', 'O(n log n)', 'O(n)', 'Yes'],
            ['Quick Sort', 'O(n log n)', 'O(n log n)', 'O(n²)', 'O(log n)', 'No']
          ]
        }
      },
      {
        heading: 'Binary Search Tree & Graph Traversal',
        body: 'In a BST, every node’s left subtree contains strictly smaller keys and its right subtree contains larger keys. Inorder traversal of a BST always yields elements in sorted ascending order. BFS explores a graph level-by-level using a FIFO queue, whereas DFS plunges along each branch using a LIFO stack.'
      }
    ],
    obsColumns: ['Module', 'Algorithm / Operation', 'Input Size / Details', 'Key Metric'],
    basicExperiments: [
      { title: 'Bubble Sort Comparison', steps: 'Choose Bubble Sort, set size to 16, click Start, and note total comparisons and swaps.', expected: 'Array sorted ascending; comparisons logged in Observations.' },
      { title: 'Quick Sort vs Bubble Sort', steps: 'Click Reset, switch to Quick Sort on the same array, and click Start.', expected: 'Quick Sort completes with far fewer comparisons than Bubble Sort.' },
      { title: 'BST Insert & Inorder Traversal', steps: 'Open the Binary Search Tree tab, enter 42, and click Insert.', expected: 'Node 42 appears and Inorder sequence stays strictly sorted.' },
      { title: 'Graph BFS Traversal', steps: 'Open Graph BFS / DFS tab, pick start node A, and click Run BFS.', expected: 'Nodes visited level-by-level starting from A.' }
    ],
    tasks: [
      { id: 'dsa-1', title: 'Run Bubble Sort on a random array of at least 16 elements and record observations.', hint: 'Select Bubble Sort, set size ≥ 16, click Start.' },
      { id: 'dsa-2', title: 'Run Quick Sort or Merge Sort on the same input size and compare total comparisons.', hint: 'Compare O(n²) vs O(n log n) in the Observation Log tab.' },
      { id: 'dsa-3', title: 'Use the BST & Graph tab to insert a new key into the Binary Search Tree.', hint: 'Switch to BST mode, enter a number like 42, click Insert.' },
      { id: 'dsa-4', title: 'Execute either BFS or DFS graph traversal from node A and verify the visited order.', hint: 'Switch to Graph mode and click Run BFS or Run DFS.' }
    ],
    quiz: [
      {
        q: 'Which sorting algorithm guarantees O(n log n) time complexity even in the worst case?',
        options: ['Bubble Sort', 'Quick Sort (last-element pivot)', 'Merge Sort', 'Insertion Sort'],
        answer: 2,
        exp: 'Merge Sort always splits the array in half and merges in linear time, guaranteeing O(n log n) in best, average, and worst cases.'
      },
      {
        q: 'Which traversal of a Binary Search Tree produces keys in sorted ascending order?',
        options: ['Preorder', 'Inorder', 'Postorder', 'Level-order'],
        answer: 1,
        exp: 'Inorder visits Left → Root → Right, which naturally visits BST nodes in ascending sorted order.'
      },
      {
        q: 'What core data structure powers Breadth-First Search (BFS)?',
        options: ['Stack (LIFO)', 'Queue (FIFO)', 'Min-Heap', 'Hash Table'],
        answer: 1,
        exp: 'BFS uses a FIFO Queue to explore all neighbors at the current depth before moving to the next level.'
      },
      {
        q: 'Which algorithm is generally fastest in practice on an already-sorted array?',
        options: ['Selection Sort', 'Insertion Sort', 'Merge Sort', 'Heap Sort'],
        answer: 1,
        exp: 'Insertion Sort checks each element once without shifting on a sorted array, running in O(n) time.'
      }
    ]
  });

  registerLab({
    id: 'dbms',
    departmentId: 'cs',
    code: 'CS402-LAB',
    title: 'Database Management Systems (SQL) Lab',
    shortTitle: 'DBMS & SQL Engine',
    semester: 'Sem 4',
    duration: '50 mins',
    difficulty: 'Intermediate',
    icon: 'database',
    color: 'linear-gradient(135deg, #0d9488, #0f766e)',
    description: 'Practice real SQL queries in a live in-browser relational engine with a pre-loaded college database (students, courses, enrollments, faculty) and auto-graded tasks.',
    aim: 'To write, execute, and verify Data Definition (DDL) and Data Manipulation (DML) SQL queries including filtering, sorting, aggregation, grouping, and table joins.',
    objectives: [
      'Inspect relational schemas with primary and foreign keys.',
      'Execute SELECT queries using WHERE, ORDER BY, DISTINCT, LIKE, IN, and BETWEEN.',
      'Summarize academic data using GROUP BY, HAVING, and aggregate functions (COUNT, AVG, MAX, MIN, SUM).',
      'Combine normalized tables using INNER JOIN and LEFT JOIN.'
    ],
    theory: [
      {
        heading: 'Logical SQL Query Evaluation Order',
        formula: 'FROM / JOIN  →  WHERE  →  GROUP BY  →  HAVING  →  SELECT  →  DISTINCT  →  ORDER BY  →  LIMIT'
      },
      {
        heading: 'Relational Schema Overview',
        body: 'The pre-loaded College Database models a normalized 3NF schema across four tables: students (student records and CGPA), faculty (department professors), courses (subjects with credits and faculty foreign key), and enrollments (many-to-many junction table recording student grades).'
      },
      {
        heading: 'Key SQL Categories',
        list: [
          'DDL (Data Definition Language): CREATE TABLE, DROP TABLE',
          'DML (Data Manipulation Language): SELECT, INSERT INTO, UPDATE, DELETE',
          'Joins: INNER JOIN returns matching rows across tables; LEFT JOIN preserves all rows from the left table.'
        ]
      }
    ],
    obsColumns: ['SQL Query', 'Status', 'Rows Returned', 'Exec Time'],
    basicExperiments: [
      { title: 'Filter Students by Dept & CGPA', steps: 'Click the "Top CSE (> 8.5)" preset chip and click Execute SQL.', expected: 'Returns CSE students with CGPA above 8.5 sorted descending.' },
      { title: 'Aggregate with GROUP BY', steps: 'Click "Group by Dept" preset and execute.', expected: 'Displays student count and average CGPA per department.' },
      { title: 'Join 3 Tables', steps: 'Click "3-Table JOIN" preset to combine students, enrollments, and courses.', expected: 'Shows student name, course title, grade, and score.' },
      { title: 'Insert a New Student Row', steps: 'Click "Insert Student" and then run SELECT * FROM students;', expected: '1 row inserted and visible in the result table.' }
    ],
    tasks: [
      { id: 'dbms-1', title: 'List all Computer Science (CSE) students with CGPA greater than 8.5.', hint: "SELECT name, cgpa FROM students WHERE dept = 'CSE' AND cgpa > 8.5 ORDER BY cgpa DESC;" },
      { id: 'dbms-2', title: 'Calculate the average CGPA and student count per department using GROUP BY.', hint: 'SELECT dept, COUNT(*) AS total, AVG(cgpa) AS avg_cgpa FROM students GROUP BY dept;' },
      { id: 'dbms-3', title: 'Join students with enrollments and courses to show enrolled course titles.', hint: 'SELECT s.name, c.title, e.grade FROM students s INNER JOIN enrollments e ON s.id = e.student_id INNER JOIN courses c ON e.course_id = c.id;' },
      { id: 'dbms-4', title: 'Insert a new student record into the students table and verify it appears.', hint: "INSERT INTO students VALUES (109, 'Meera Nair', 'CSE', 5, 9.1, 'Chennai');" }
    ],
    quiz: [
      {
        q: 'Which SQL clause filters groups AFTER aggregation has been performed?',
        options: ['WHERE', 'HAVING', 'ORDER BY', 'GROUP BY'],
        answer: 1,
        exp: 'WHERE filters individual rows before grouping; HAVING filters grouped aggregate results.'
      },
      {
        q: 'Which join returns all rows from the left table even when there is no match in the right table?',
        options: ['INNER JOIN', 'CROSS JOIN', 'LEFT JOIN', 'SELF JOIN'],
        answer: 2,
        exp: 'LEFT JOIN retains every row from the left table and fills unmatched right-table columns with NULL.'
      },
      {
        q: 'What does a Foreign Key enforce between two relational tables?',
        options: ['Query speed', 'Referential integrity', 'Alphabetical sorting', 'Data encryption'],
        answer: 1,
        exp: 'A Foreign Key ensures values in the child table match existing primary key values in the parent table.'
      },
      {
        q: 'Which aggregate function returns the total number of rows matching a query?',
        options: ['SUM(*)', 'TOTAL(*)', 'COUNT(*)', 'LENGTH(*)'],
        answer: 2,
        exp: 'COUNT(*) counts all rows in the result set or group.'
      }
    ]
  });

  registerLab({
    id: 'os',
    departmentId: 'cs',
    code: 'CS405-LAB',
    title: 'Operating Systems Lab — CPU Scheduling',
    shortTitle: 'OS CPU Scheduling',
    semester: 'Sem 4',
    duration: '45 mins',
    difficulty: 'Intermediate',
    icon: 'cpu',
    color: 'linear-gradient(135deg, #7c3aed, #6d28d9)',
    description: 'Simulate FCFS, SJF, SRTF, Round Robin, and Priority scheduling with live Gantt charts, CT/TAT/WT/RT tables, and multi-algorithm comparison charts.',
    aim: 'To simulate non-preemptive and preemptive CPU scheduling policies, visualize process execution via Gantt charts, and evaluate turnaround and waiting times.',
    objectives: [
      'Construct and interpret CPU scheduling Gantt charts including idle CPU intervals.',
      'Compute Completion Time (CT), Turnaround Time (TAT), Waiting Time (WT), and Response Time (RT).',
      'Analyze how Round Robin Time Quantum affects average waiting time and responsiveness.',
      'Compare all scheduling policies side-by-side on an identical workload.'
    ],
    theory: [
      {
        heading: 'Core Scheduling Formulas',
        formula: 'Turnaround Time (TAT) = Completion Time (CT) − Arrival Time (AT)\nWaiting Time (WT)     = Turnaround Time (TAT) − Burst Time (BT)\nResponse Time (RT)    = First CPU Start Time − Arrival Time (AT)\nCPU Utilization (%)   = (Total Busy Time / Total Schedule Span) × 100'
      },
      {
        heading: 'Algorithm Characteristics',
        table: {
          headers: ['Algorithm', 'Preemptive', 'Strength', 'Weakness'],
          rows: [
            ['FCFS', 'No', 'Simple, starvation-free', 'Convoy effect for short jobs'],
            ['SJF', 'No', 'Optimal avg WT (non-preemptive)', 'Requires burst estimate; starvation'],
            ['SRTF', 'Yes', 'Minimum possible avg WT', 'High context-switch overhead'],
            ['Round Robin', 'Yes', 'Fair time-sharing response time', 'Sensitive to time quantum q'],
            ['Priority', 'Both', 'Handles critical jobs first', 'Indefinite blocking without aging']
          ]
        }
      }
    ],
    obsColumns: ['Algorithm', 'Processes', 'Avg TAT', 'Avg WT'],
    basicExperiments: [
      { title: 'FCFS Scheduling Baseline', steps: 'Select FCFS and click Run Simulation on the default 4 processes.', expected: 'Gantt chart shows P1 → P2 → P3 → P4; Avg WT = 8.75.' },
      { title: 'Round Robin Time Quantum', steps: 'Select Round Robin, set Quantum = 2, and click Run Simulation.', expected: 'CPU slices alternate every 2 time units fairly.' },
      { title: 'Compare All Policies', steps: 'Click "Compare All Algorithms" to rank every policy by Avg Waiting Time.', expected: 'SRTF achieves the lowest average waiting time.' }
    ],
    tasks: [
      { id: 'os-1', title: 'Simulate FCFS on the default workload and log the average waiting time.', hint: 'Select FCFS and click Run Simulation.' },
      { id: 'os-2', title: 'Run Round Robin with Time Quantum = 2 and inspect the Gantt chart slices.', hint: 'Select Round Robin, set Quantum to 2, click Run Simulation.' },
      { id: 'os-3', title: 'Run SRTF (Preemptive) and compare its Avg WT against FCFS.', hint: 'SRTF minimizes average waiting time.' },
      { id: 'os-4', title: 'Click "Compare All Algorithms" to verify which policy achieves the lowest Avg WT.', hint: 'Use the Compare All button in the control bar.' }
    ],
    quiz: [
      {
        q: 'Which CPU scheduling algorithm is provably optimal for minimizing average waiting time?',
        options: ['FCFS', 'Round Robin', 'SRTF (Shortest Remaining Time First)', 'LIFO'],
        answer: 2,
        exp: 'SRTF always executes the ready process with the smallest remaining burst time, achieving minimal average waiting time.'
      },
      {
        q: 'What is the "Convoy Effect" commonly associated with FCFS?',
        options: ['Memory leaks from context switches', 'Short processes stuck waiting behind a long CPU-bound process', 'Infinite priority aging', 'Too many interrupts'],
        answer: 1,
        exp: 'When a long burst process arrives first in FCFS, all subsequent shorter jobs wait behind it, inflating average waiting time.'
      },
      {
        q: 'Turnaround Time (TAT) is defined as:',
        options: ['CT − BT', 'CT − AT', 'BT − AT', 'AT + WT'],
        answer: 1,
        exp: 'Turnaround time is the total elapsed time from process arrival to completion: CT − AT.'
      },
      {
        q: 'If the Round Robin time quantum becomes very large (larger than the longest burst), Round Robin behaves like:',
        options: ['SJF', 'FCFS', 'Priority Scheduling', 'SRTF'],
        answer: 1,
        exp: 'Every process finishes within a single quantum without preemption, reducing Round Robin to FCFS.'
      }
    ]
  });

  registerLab({
    id: 'networks',
    departmentId: 'cs',
    code: 'CS501-LAB',
    title: 'Computer Networks Lab — Subnetting & OSI',
    shortTitle: 'Networks & OSI',
    semester: 'Sem 5',
    duration: '40 mins',
    difficulty: 'Intermediate',
    icon: 'network',
    color: 'linear-gradient(135deg, #0284c7, #0369a1)',
    description: 'Interactive IPv4 CIDR Subnet Calculator with colored 32-bit binary visualization and an animated OSI 7-Layer Packet Encapsulation simulator.',
    aim: 'To compute IPv4 CIDR subnet boundaries using binary bit-masking and trace packet encapsulation/decapsulation across the 7-layer OSI reference model.',
    objectives: [
      'Split an IPv4 address into Network bits and Host bits for any CIDR prefix (/8 to /30).',
      'Derive Network ID, Broadcast Address, Subnet Mask, Wildcard Mask, and Usable Host Range.',
      'Observe how application payloads gain headers down the sender stack (Encapsulation).',
      'Differentiate protocols operating at Application, Transport, Network, and Data Link layers.'
    ],
    theory: [
      {
        heading: 'IPv4 CIDR Bit-Masking Formulas',
        formula: 'Host Bits (h)       = 32 − Prefix Length (/n)\nTotal Addresses     = 2^h\nUsable Host IPs     = 2^h − 2  (excluding Network & Broadcast addresses)\nNetwork Address     = IP AND Subnet Mask\nBroadcast Address   = IP OR  Wildcard Mask'
      },
      {
        heading: 'OSI 7-Layer Protocol Data Units (PDUs)',
        table: {
          headers: ['Layer', 'Name', 'PDU', 'Example Protocols'],
          rows: [
            ['7', 'Application', 'Data', 'HTTP, HTTPS, DNS, FTP, SMTP'],
            ['6', 'Presentation', 'Data', 'TLS/SSL, JSON, JPEG, UTF-8'],
            ['5', 'Session', 'Data', 'RPC, NetBIOS, SIP'],
            ['4', 'Transport', 'Segment', 'TCP, UDP'],
            ['3', 'Network', 'Packet', 'IPv4, IPv6, ICMP, OSPF'],
            ['2', 'Data Link', 'Frame', 'Ethernet, Wi-Fi (802.11), ARP'],
            ['1', 'Physical', 'Bits', 'Fiber, Copper, Radio Waves']
          ]
        }
      }
    ],
    obsColumns: ['Module', 'Target / Protocol', 'Prefix / Hops', 'Result Summary'],
    basicExperiments: [
      { title: 'Calculate a /26 Subnet', steps: 'Enter 192.168.10.45 with prefix /26 and click Calculate & Log.', expected: 'Network = 192.168.10.0, Broadcast = 192.168.10.63, Usable = 62.' },
      { title: 'Prefix Shift (/26 → /25)', steps: 'Slide CIDR prefix from /26 to /25.', expected: 'Usable hosts double from 62 to 126.' },
      { title: 'Trace HTTPS Across OSI Layers', steps: 'Open Packet Journey tab, select HTTPS, and click Send Packet.', expected: 'Animates Layers 7 down to 1 across Client → Switch → Router → Firewall → Server.' }
    ],
    tasks: [
      { id: 'net-1', title: 'Calculate subnet details for 192.168.10.45 with CIDR /26.', hint: 'Enter 192.168.10.45, slide prefix to /26, click Calculate & Log.' },
      { id: 'net-2', title: 'Observe how usable hosts double when decreasing the prefix from /26 to /25.', hint: 'Every host bit added doubles address space.' },
      { id: 'net-3', title: 'Switch to Packet Journey tab and run the HTTPS (TCP + TLS) simulation.', hint: 'Click Send Packet and watch all 7 OSI layers.' },
      { id: 'net-4', title: 'Run a DNS Query or ICMP Ping simulation to compare transport/network headers.', hint: 'Select ICMP Ping from the protocol selector.' }
    ],
    quiz: [
      {
        q: 'How many usable host IP addresses are available in a /26 IPv4 subnet?',
        options: ['30', '62', '64', '126'],
        answer: 1,
        exp: 'A /26 leaves 32 − 26 = 6 host bits. 2⁶ = 64 total addresses minus 2 (network & broadcast) = 62 usable hosts.'
      },
      {
        q: 'At which OSI layer do routers forward IP packets using logical addresses?',
        options: ['Layer 2 — Data Link', 'Layer 3 — Network', 'Layer 4 — Transport', 'Layer 7 — Application'],
        answer: 1,
        exp: 'Routers operate at Layer 3 (Network), inspecting IP headers to determine the next hop.'
      },
      {
        q: 'What is the Protocol Data Unit (PDU) name at the Transport Layer (Layer 4)?',
        options: ['Bit', 'Frame', 'Packet', 'Segment'],
        answer: 3,
        exp: 'TCP/UDP encapsulate data into Segments (or Datagrams for UDP) at Layer 4.'
      },
      {
        q: 'What is the dotted-decimal subnet mask for a /24 network?',
        options: ['255.255.0.0', '255.255.255.0', '255.255.255.128', '255.255.255.192'],
        answer: 1,
        exp: '24 leading 1-bits equal 255.255.255.0.'
      }
    ]
  });

  registerLab({
    id: 'digital',
    departmentId: 'cs',
    code: 'CS304-LAB',
    title: 'Digital Logic & Computer Architecture Lab',
    shortTitle: 'Digital Logic Gates',
    semester: 'Sem 3',
    duration: '35 mins',
    difficulty: 'Beginner',
    icon: 'chip',
    color: 'linear-gradient(135deg, #d97706, #b45309)',
    description: 'Interactive Boolean logic gate & combinational circuit simulator featuring preset circuits (Half Adder, Full Adder, 2:1 MUX, Logic Gates) and live Truth Tables.',
    aim: 'To verify the logical behavior of fundamental logic gates and combinational arithmetic/routing circuits using interactive inputs, animated signal wires, and truth tables.',
    objectives: [
      'Verify Boolean expressions for AND, OR, NOT, NAND, NOR, XOR, and XNOR gates.',
      'Test a Half Adder circuit and observe its Sum (A ⊕ B) and Carry (A · B) outputs.',
      'Verify a Full Adder circuit across all 8 input combinations (A, B, Cin).',
      'Inspect a 2:1 Multiplexer selecting between input channels D0 and D1 via Select line S.'
    ],
    theory: [
      {
        heading: 'Universal Gates & De Morgan’s Theorems',
        formula: "De Morgan's Law 1:  (A · B)' = A' + B'\nDe Morgan's Law 2:  (A + B)' = A' · B'\nHalf Adder:         Sum = A ⊕ B,   Carry = A · B\nFull Adder:         Sum = A ⊕ B ⊕ Cin,   Cout = (A · B) + (Cin · (A ⊕ B))\n2:1 Multiplexer:    Y = (S' · D0) + (S · D1)"
      },
      {
        heading: 'Why NAND & NOR Are Universal',
        body: 'Any Boolean function can be implemented exclusively using NAND gates or exclusively using NOR gates, which reduces manufacturing complexity in modern CMOS integrated circuits.'
      }
    ],
    obsColumns: ['Circuit', 'Inputs', 'Outputs', 'Boolean Check'],
    basicExperiments: [
      { title: 'Basic XOR Gate', steps: 'Select Single Gate Lab → XOR, then toggle A and B.', expected: 'Output Y = 1 only when A and B differ.' },
      { title: 'Half Adder Verification', steps: 'Choose Half Adder and set A = 1, B = 1.', expected: 'Sum = 0, Carry = 1 (active truth table row highlighted).' },
      { title: 'Full Adder Verification', steps: 'Choose Full Adder and set A = 1, B = 1, Cin = 1.', expected: 'Sum = 1, Cout = 1.' },
      { title: '2:1 Multiplexer Routing', steps: 'Choose 2:1 MUX, set D0 = 1, D1 = 0, and flip Select S.', expected: 'Y follows D0 when S = 0 and D1 when S = 1.' }
    ],
    tasks: [
      { id: 'dig-1', title: 'Select the Half Adder preset and verify A=1, B=1 produces Sum=0, Carry=1.', hint: 'Toggle switches A and B ON, then click Log Observation.' },
      { id: 'dig-2', title: 'Select the Full Adder preset and test A=1, B=1, Cin=1 (Sum=1, Cout=1).', hint: 'Switch preset to Full Adder and flip all three inputs ON.' },
      { id: 'dig-3', title: 'Test the 2:1 MUX preset and switch S between 0 and 1 to verify routing.', hint: 'Set D0=1, D1=0, then toggle Select line S.' },
      { id: 'dig-4', title: 'Inspect an XOR gate output and confirm it outputs 1 only when inputs differ.', hint: 'Use Single Gate Lab preset with XOR.' }
    ],
    quiz: [
      {
        q: 'Which two gates are known as "Universal Gates"?',
        options: ['AND and OR', 'XOR and XNOR', 'NAND and NOR', 'NOT and AND'],
        answer: 2,
        exp: 'NAND and NOR can each independently construct any other logic gate (NOT, AND, OR, XOR).'
      },
      {
        q: 'For a Half Adder with inputs A = 1 and B = 1, what are Sum and Carry?',
        options: ['Sum = 1, Carry = 1', 'Sum = 0, Carry = 1', 'Sum = 1, Carry = 0', 'Sum = 0, Carry = 0'],
        answer: 1,
        exp: 'In binary addition, 1 + 1 = 10₂, meaning Sum = 0 (1 ⊕ 1) and Carry = 1 (1 · 1).'
      },
      {
        q: 'How many rows appear in the truth table of a 3-input combinational circuit?',
        options: ['3', '6', '8', '9'],
        answer: 2,
        exp: 'An n-input binary circuit has 2ⁿ possible input combinations: 2³ = 8.'
      },
      {
        q: 'Which gate outputs 1 only when both inputs are different?',
        options: ['XNOR', 'XOR', 'NOR', 'AND'],
        answer: 1,
        exp: 'Exclusive-OR (XOR) outputs 1 when the number of 1 inputs is odd.'
      }
    ]
  });

  registerLab({
    id: 'coding',
    departmentId: 'cs',
    code: 'CS201-LAB',
    title: 'Programming & Problem Solving Lab',
    shortTitle: 'Code Playground',
    semester: 'Sem 2',
    duration: '45 mins',
    difficulty: 'Beginner',
    icon: 'code',
    color: 'linear-gradient(135deg, #059669, #047857)',
    description: 'Write, run, and auto-grade classic CS lab programs right inside your browser with live console output, safe timeout protection, and automated test cases.',
    aim: 'To design, implement, execute, and unit-test foundational programming problems covering recursion, number theory, string manipulation, and searching.',
    objectives: [
      'Translate algorithmic steps into clean, bug-free executable code.',
      'Validate edge cases (0, 1, negative inputs, empty arrays) via automated test suites.',
      'Inspect runtime console output and execution duration in milliseconds.',
      'Develop habits of modular function design.'
    ],
    theory: [
      {
        heading: 'Safe In-Browser Execution Engine',
        body: 'Code runs safely inside your browser using an isolated execution wrapper with captured console output and automated assertion checking. No backend server, compiler installation, or internet connection is required.'
      },
      {
        heading: 'Debugging & Testing Strategy',
        list: [
          'Always verify base cases first (e.g., n = 0 or empty array).',
          'Use console.log() strategically to trace variable states across iterations.',
          'Check boundary conditions like off-by-one errors in Binary Search (low <= high).'
        ]
      }
    ],
    obsColumns: ['File', 'Language', 'Status', 'Exec Time'],
    basicExperiments: [
      { title: 'Hello World (Python)', steps: 'Pick "Exp 1: Hello World (Python)" from the Basic Experiments dropdown and click Run Code.', expected: 'Prints greeting using your stdin name.' },
      { title: 'Factorial (Python / Java / C / C++)', steps: 'Load Factorial in your chosen language extension and click Run Code.', expected: 'Input 5 prints "5! = 120".' },
      { title: 'Fibonacci Series (Python)', steps: 'Load Exp 3 and enter N = 8 in Program Input (stdin).', expected: 'Prints: 0 1 1 2 3 5 8 13.' },
      { title: 'Custom Program (Any Extension)', steps: 'Click "+ New" to create a file (.py, .java, .c, .cpp, .js, .html, .sql), write your own code, save & run.', expected: 'Code executes (or live-previews for HTML) and saves to your account.' }
    ],
    tasks: [
      { id: 'code-1', title: 'Run and pass all test cases for Factorial of a Number.', hint: 'Select Factorial and click Run & Grade Tests.' },
      { id: 'code-2', title: 'Run and pass all test cases for Prime Number Checker.', hint: 'Verify edge cases like 1 (false) and 2 (true).' },
      { id: 'code-3', title: 'Run and pass all test cases for Binary Search.', hint: 'Ensure it returns -1 when target is missing.' },
      { id: 'code-4', title: 'Solve or pass the Palindrome String problem and log your result.', hint: 'Ignore case and spaces for bonus robustness.' }
    ],
    quiz: [
      {
        q: 'What is the time complexity of Binary Search on a sorted array of size n?',
        options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
        answer: 1,
        exp: 'Binary Search halves the search interval on every comparison, yielding O(log n) time.'
      },
      {
        q: 'Which base case prevents infinite recursion when computing factorial(n)?',
        options: ['if (n < 10) return n;', 'if (n <= 1) return 1;', 'if (n == 2) return 1;', 'No base case needed'],
        answer: 1,
        exp: 'Both 0! and 1! equal 1, terminating the recursive call stack.'
      },
      {
        q: 'To check if an integer n > 1 is prime, we only need to test divisors up to:',
        options: ['n − 1', 'n / 2', '√n', 'log₂(n)'],
        answer: 2,
        exp: 'If n has a factor larger than √n, its paired factor must be smaller than √n.'
      },
      {
        q: 'What does a unit test verify?',
        options: ['UI color scheme', 'Correctness of an individual function against expected outputs', 'Server RAM usage', 'Database disk size'],
        answer: 1,
        exp: 'Unit tests validate isolated functions across normal and edge-case inputs.'
      }
    ]
  });
})();
