// server/curriculum.js
// 12 Individual CS Labs x 10 Basic Programs = 120 Programs
// BSc CS I  : Sem 1 (C Lab, HTML Lab)       · Sem 2 (Python Lab)
// BSc CS II : Sem 3 (Java Lab, DSA Lab)     · Sem 4 (PHP Lab)
// BSc CS III: Sem 5 (R Lab)                 · Sem 6 (SQL Lab)
// MSc CS I  : Sem 1 (Linux Bash Lab)        · Sem 2 (Fullstack Lab)
// MSc CS II : Sem 3 (AI & ML Lab)           · Sem 4 (Microprocessor 8085 Lab)

const CLASSES = [
  { name: "BSc CS I", semesters: ["Sem 1", "Sem 2"] },
  { name: "BSc CS II", semesters: ["Sem 3", "Sem 4"] },
  { name: "BSc CS III", semesters: ["Sem 5", "Sem 6"] },
  { name: "MSc CS I", semesters: ["Sem 1", "Sem 2"] },
  { name: "MSc CS II", semesters: ["Sem 3", "Sem 4"] }
];

const LABS = [
  {
    id: "c",
    degree: "BSc CS I",
    semester: "Sem 1",
    title: "C Programming Lab",
    shortTitle: "C Lab",
    mode: "console",
    defaultLang: "c",
    color: "#8458B3",
    description: "Structured C programming: I/O, loops, arrays, strings, functions, and pointers.",
    programs: [
      { title: "1. Hello World", language: "c", filename: "hello.c", stdin: "", code: `#include <stdio.h>\nint main() {\n    printf("Hello, C Virtual Lab!\\n");\n    return 0;\n}` },
      { title: "2. Sum of Two Numbers", language: "c", filename: "sum.c", stdin: "12 18", code: `#include <stdio.h>\nint main() {\n    int a = 0, b = 0;\n    scanf("%d %d", &a, &b);\n    printf("Sum = %d\\n", a + b);\n    return 0;\n}` },
      { title: "3. Even or Odd Check", language: "c", filename: "even_odd.c", stdin: "7", code: `#include <stdio.h>\nint main() {\n    int n = 0;\n    scanf("%d", &n);\n    printf("%d is %s\\n", n, (n % 2 == 0) ? "Even" : "Odd");\n    return 0;\n}` },
      { title: "4. Factorial of N", language: "c", filename: "factorial.c", stdin: "5", code: `#include <stdio.h>\nint main() {\n    int n = 5; long long f = 1;\n    scanf("%d", &n);\n    for (int i = 2; i <= n; i++) f *= i;\n    printf("%d! = %lld\\n", n, f);\n    return 0;\n}` },
      { title: "5. Fibonacci Series", language: "c", filename: "fibonacci.c", stdin: "8", code: `#include <stdio.h>\nint main() {\n    int n = 8, a = 0, b = 1;\n    scanf("%d", &n);\n    for (int i = 0; i < n; i++) { printf("%d ", a); int t = a + b; a = b; b = t; }\n    printf("\\n");\n    return 0;\n}` },
      { title: "6. Largest of Three", language: "c", filename: "largest.c", stdin: "14 29 9", code: `#include <stdio.h>\nint main() {\n    int a, b, c;\n    scanf("%d %d %d", &a, &b, &c);\n    int m = a > b ? (a > c ? a : c) : (b > c ? b : c);\n    printf("Largest = %d\\n", m);\n    return 0;\n}` },
      { title: "7. Prime Number Check", language: "c", filename: "prime.c", stdin: "29", code: `#include <stdio.h>\nint main() {\n    int n = 0, prime = 1;\n    scanf("%d", &n);\n    if (n <= 1) prime = 0;\n    for (int i = 2; i * i <= n; i++) if (n % i == 0) prime = 0;\n    printf("%d is %s\\n", n, prime ? "Prime" : "Not Prime");\n    return 0;\n}` },
      { title: "8. Reverse an Integer", language: "c", filename: "reverse.c", stdin: "12345", code: `#include <stdio.h>\nint main() {\n    int n = 0, rev = 0;\n    scanf("%d", &n);\n    while (n != 0) { rev = rev * 10 + n % 10; n /= 10; }\n    printf("Reversed = %d\\n", rev);\n    return 0;\n}` },
      { title: "9. Sum of Array Elements", language: "c", filename: "array_sum.c", stdin: "", code: `#include <stdio.h>\nint main() {\n    int a[] = {10, 20, 30, 40, 50}, sum = 0;\n    for (int i = 0; i < 5; i++) sum += a[i];\n    printf("Array Sum = %d\\n", sum);\n    return 0;\n}` },
      { title: "10. Swap Using Pointers", language: "c", filename: "swap_ptr.c", stdin: "", code: `#include <stdio.h>\nvoid swap(int *x, int *y) { int t = *x; *x = *y; *y = t; }\nint main() {\n    int a = 5, b = 10;\n    swap(&a, &b);\n    printf("a=%d, b=%d\\n", a, b);\n    return 0;\n}` }
    ]
  },
  {
    id: "html",
    degree: "BSc CS I",
    semester: "Sem 1",
    title: "HTML & CSS Lab",
    shortTitle: "HTML Lab",
    mode: "web",
    defaultLang: "html",
    color: "#494D5F",
    description: "Build structured web pages with headings, lists, tables, forms, semantic tags, and CSS.",
    programs: [
      { title: "1. Headings & Paragraphs", language: "html", filename: "headings.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{font-family:sans-serif;background:#E5EAF5;color:#494D5F;padding:24px;}h1{color:#8458B3;}</style></head><body><h1>Hello HTML5!</h1><h2>Subheading</h2><p>HTML structures every webpage on the internet.</p></body></html>` },
      { title: "2. Ordered & Unordered Lists", language: "html", filename: "lists.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{font-family:sans-serif;padding:20px;background:#fff;}h3{color:#8458B3;}</style></head><body><h3>CS Subjects</h3><ul><li>C Programming</li><li>HTML & CSS</li><li>Python</li></ul><h3>Steps</h3><ol><li>Write Code</li><li>Save</li><li>Preview</li></ol></body></html>` },
      { title: "3. Student Marks Table", language: "html", filename: "table.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{font-family:sans-serif;padding:20px;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #8458B3;padding:8px;}th{background:#8458B3;color:#fff;}</style></head><body><h2>Marks Table</h2><table><tr><th>Roll</th><th>Name</th><th>Mark</th></tr><tr><td>CS101</td><td>Ananya</td><td>94</td></tr><tr><td>CS102</td><td>Karthik</td><td>88</td></tr></table></body></html>` },
      { title: "4. Registration Form", language: "html", filename: "form.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{font-family:sans-serif;background:#E5EAF5;padding:24px;}form{background:#fff;padding:20px;border-radius:10px;max-width:300px;}input,button{width:100%;padding:8px;margin:6px 0;box-sizing:border-box;}button{background:#8458B3;color:#fff;border:none;border-radius:6px;}</style></head><body><form onsubmit="event.preventDefault();alert('Saved!');"><h3>Register</h3><input placeholder="Name" required><input type="email" placeholder="Email" required><button>Submit</button></form></body></html>` },
      { title: "5. Styled Profile Card", language: "html", filename: "card.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{display:grid;place-items:center;height:90vh;margin:0;background:#E5EAF5;font-family:sans-serif;}.card{background:#fff;padding:24px;border-radius:12px;border-top:5px solid #8458B3;text-align:center;box-shadow:0 8px 20px rgba(0,0,0,.1);}.pill{background:#A0D2EB;padding:4px 10px;border-radius:99px;font-size:12px;}</style></head><body><div class="card"><h2>Aarav Sharma</h2><span class="pill">BSc CS I</span><p>Web Design Lab</p></div></body></html>` },
      { title: "6. Navigation Bar", language: "html", filename: "navbar.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{margin:0;font-family:sans-serif;}nav{background:#494D5F;padding:12px 20px;display:flex;gap:18px;}a{color:#E5EAF5;text-decoration:none;font-weight:bold;}a:hover{color:#A0D2EB;}</style></head><body><nav><a href="#">Home</a><a href="#">Labs</a><a href="#">Quiz</a><a href="#">Contact</a></nav><p style="padding:20px;">Simple Flexbox Navbar</p></body></html>` },
      { title: "7. CSS Grid Gallery", language: "html", filename: "grid.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{font-family:sans-serif;padding:20px;background:#E5EAF5;}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;}.box{background:#fff;padding:24px;text-align:center;border-radius:10px;border:2px solid #D0BDF4;font-weight:bold;}</style></head><body><div class="g"><div class="box">Box 1</div><div class="box">Box 2</div><div class="box">Box 3</div><div class="box">Box 4</div><div class="box">Box 5</div><div class="box">Box 6</div></div></body></html>` },
      { title: "8. Semantic Blog Layout", language: "html", filename: "semantic.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{font-family:sans-serif;margin:0;}header,footer{background:#494D5F;color:#fff;padding:14px;text-align:center;}main{padding:20px;background:#E5EAF5;}article{background:#fff;padding:16px;border-radius:8px;}</style></head><body><header><b>Campus Blog</b></header><main><article><h3>Semantic HTML</h3><p>Use header, nav, main, article, and footer for accessibility.</p></article></main><footer>© 2026 CampusVLab</footer></body></html>` },
      { title: "9. Details / Accordion", language: "html", filename: "accordion.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{font-family:sans-serif;padding:20px;background:#E5EAF5;}details{background:#fff;padding:12px;border-radius:8px;margin-bottom:8px;}summary{font-weight:bold;color:#8458B3;cursor:pointer;}</style></head><body><details open><summary>What is HTML?</summary><p>HyperText Markup Language structures web pages.</p></details><details><summary>What is CSS?</summary><p>Cascading Style Sheets controls layout and design.</p></details></body></html>` },
      { title: "10. Pricing / Plan Cards", language: "html", filename: "plans.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{font-family:sans-serif;background:#E5EAF5;padding:20px;}.row{display:flex;gap:12px;}.p{flex:1;background:#fff;padding:18px;border-radius:12px;text-align:center;}.hi{border:2px solid #8458B3;}button{background:#8458B3;color:#fff;border:none;padding:8px 16px;border-radius:99px;}</style></head><body><div class="row"><div class="p"><h3>Basic</h3><p>Free</p><button>Start</button></div><div class="p hi"><h3>Pro</h3><p>All Labs</p><button>Join</button></div></div></body></html>` }
    ]
  },
  {
    id: "python",
    degree: "BSc CS I",
    semester: "Sem 2",
    title: "Python Lab",
    shortTitle: "Python",
    mode: "console",
    defaultLang: "python",
    color: "#8458B3",
    description: "Core Python scripting: I/O, conditionals, recursion, lists, strings, and dictionaries.",
    programs: [
      { title: "1. Hello & Greeting", language: "python", filename: "hello.py", stdin: "Student", code: `name = input().strip() or "Student"\nprint(f"Hello, {name}! Welcome to Python Lab.")` },
      { title: "2. Arithmetic Calculator", language: "python", filename: "calc.py", stdin: "20 4", code: `a, b = map(int, input().split())\nprint("Add:", a + b, "Sub:", a - b, "Mul:", a * b, "Div:", a / b)` },
      { title: "3. Prime Number Check", language: "python", filename: "prime.py", stdin: "29", code: `def is_prime(n):\n    return n > 1 and all(n % i != 0 for i in range(2, int(n**0.5) + 1))\nn = int(input().strip())\nprint("Prime" if is_prime(n) else "Not Prime")` },
      { title: "4. Factorial (Recursion)", language: "python", filename: "factorial.py", stdin: "6", code: `def fact(n): return 1 if n <= 1 else n * fact(n - 1)\nn = int(input().strip())\nprint(f"{n}! = {fact(n)}")` },
      { title: "5. Fibonacci Series", language: "python", filename: "fibonacci.py", stdin: "8", code: `n = int(input().strip())\na, b = 0, 1\nout = []\nfor _ in range(n): out.append(str(a)); a, b = b, a + b\nprint(" ".join(out))` },
      { title: "6. Palindrome Check", language: "python", filename: "palindrome.py", stdin: "Madam", code: `s = input().strip().lower()\nprint("Palindrome" if s == s[::-1] else "Not Palindrome")` },
      { title: "7. List Sum & Average", language: "python", filename: "list_avg.py", stdin: "10 20 30 40 50", code: `nums = list(map(int, input().split()))\nprint("Sum:", sum(nums), "Avg:", sum(nums)/len(nums))` },
      { title: "8. Count Vowels", language: "python", filename: "vowels.py", stdin: "CampusVLab", code: `text = input().strip()\nprint("Vowels:", sum(1 for c in text.lower() if c in "aeiou"))` },
      { title: "9. Multiplication Table", language: "python", filename: "table.py", stdin: "7", code: `n = int(input().strip())\nfor i in range(1, 11): print(f"{n} x {i} = {n*i}")` },
      { title: "10. Dictionary Lookup", language: "python", filename: "dict.py", stdin: "CS102", code: `marks = {"CS101": 91, "CS102": 85, "CS103": 78}\nk = input().strip()\nprint(k, "->", marks.get(k, "Not Found"))` }
    ]
  },
  {
    id: "java",
    degree: "BSc CS II",
    semester: "Sem 3",
    title: "Java Lab",
    shortTitle: "Java",
    mode: "console",
    defaultLang: "java",
    color: "#494D5F",
    description: "Object-oriented Java: classes, inheritance, polymorphism, exceptions, and collections.",
    programs: [
      { title: "1. Hello Java", language: "java", filename: "Main.java", stdin: "", code: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Welcome to Java Lab!");\n    }\n}` },
      { title: "2. Sum Using Scanner", language: "java", filename: "Main.java", stdin: "15 25", code: `import java.util.Scanner;\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int a = sc.nextInt(), b = sc.nextInt();\n        System.out.println("Sum = " + (a + b));\n    }\n}` },
      { title: "3. Factorial Method", language: "java", filename: "Main.java", stdin: "6", code: `import java.util.Scanner;\npublic class Main {\n    static long fact(int n) { return n <= 1 ? 1 : n * fact(n - 1); }\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.hasNextInt() ? sc.nextInt() : 6;\n        System.out.println(n + "! = " + fact(n));\n    }\n}` },
      { title: "4. Prime Checker", language: "java", filename: "Main.java", stdin: "29", code: `import java.util.Scanner;\npublic class Main {\n    public static void main(String[] args) {\n        int n = new Scanner(System.in).nextInt();\n        boolean ok = n > 1;\n        for (int i = 2; i * i <= n; i++) if (n % i == 0) ok = false;\n        System.out.println(n + (ok ? " is Prime" : " is Not Prime"));\n    }\n}` },
      { title: "5. Fibonacci Series", language: "java", filename: "Main.java", stdin: "7", code: `public class Main {\n    public static void main(String[] args) {\n        int n = 7, a = 0, b = 1;\n        for (int i = 0; i < n; i++) { System.out.print(a + " "); int t = a + b; a = b; b = t; }\n        System.out.println();\n    }\n}` },
      { title: "6. Class & Constructor", language: "java", filename: "Main.java", stdin: "", code: `class Student {\n    String name; int mark;\n    Student(String n, int m) { name = n; mark = m; }\n    void show() { System.out.println(name + " -> " + mark); }\n}\npublic class Main {\n    public static void main(String[] args) { new Student("Ananya", 95).show(); }\n}` },
      { title: "7. Inheritance Example", language: "java", filename: "Main.java", stdin: "", code: `class Animal { void sound() { System.out.println("Sound"); } }\nclass Dog extends Animal { void sound() { System.out.println("Bark!"); } }\npublic class Main {\n    public static void main(String[] args) { Animal a = new Dog(); a.sound(); }\n}` },
      { title: "8. String Palindrome", language: "java", filename: "Main.java", stdin: "racecar", code: `import java.util.Scanner;\npublic class Main {\n    public static void main(String[] args) {\n        String s = new Scanner(System.in).next();\n        String r = new StringBuilder(s).reverse().toString();\n        System.out.println(s.equalsIgnoreCase(r) ? "Palindrome" : "Not Palindrome");\n    }\n}` },
      { title: "9. Exception Handling", language: "java", filename: "Main.java", stdin: "", code: `public class Main {\n    public static void main(String[] args) {\n        try { int x = 10 / 0; System.out.println(x); }\n        catch (ArithmeticException e) { System.out.println("Caught: " + e.getMessage()); }\n    }\n}` },
      { title: "10. ArrayList Demo", language: "java", filename: "Main.java", stdin: "", code: `import java.util.*;\npublic class Main {\n    public static void main(String[] args) {\n        ArrayList<String> list = new ArrayList<>(Arrays.asList("Java", "Python", "SQL"));\n        Collections.sort(list);\n        System.out.println("Sorted: " + list);\n    }\n}` }
    ]
  },
  {
    id: "dsa",
    degree: "BSc CS II",
    semester: "Sem 3",
    title: "DSA Lab (Animated)",
    shortTitle: "DSA Lab",
    mode: "dsa",
    defaultLang: "python",
    color: "#8458B3",
    description: "Data Structures & Algorithms with live animated Sorting, BST, and Graph BFS/DFS diagrams.",
    programs: [
      { title: "1. Bubble Sort", language: "python", filename: "bubble_sort.py", stdin: "", code: `a = [42, 17, 8, 91, 25, 63]\nfor i in range(len(a)-1):\n    for j in range(len(a)-i-1):\n        if a[j] > a[j+1]: a[j], a[j+1] = a[j+1], a[j]\nprint("Bubble Sorted:", a)` },
      { title: "2. Selection Sort", language: "python", filename: "selection_sort.py", stdin: "", code: `a = [64, 25, 12, 22, 11]\nfor i in range(len(a)-1):\n    m = min(range(i, len(a)), key=lambda x: a[x])\n    a[i], a[m] = a[m], a[i]\nprint("Selection Sorted:", a)` },
      { title: "3. Insertion Sort", language: "python", filename: "insertion_sort.py", stdin: "", code: `a = [12, 11, 13, 5, 6]\nfor i in range(1, len(a)):\n    key = a[i]; j = i - 1\n    while j >= 0 and a[j] > key: a[j+1] = a[j]; j -= 1\n    a[j+1] = key\nprint("Insertion Sorted:", a)` },
      { title: "4. Merge Sort", language: "python", filename: "merge_sort.py", stdin: "", code: `def ms(a):\n    if len(a) <= 1: return a\n    m = len(a)//2\n    l, r = ms(a[:m]), ms(a[m:])\n    out = []\n    while l and r: out.append(l.pop(0) if l[0] <= r[0] else r.pop(0))\n    return out + l + r\nprint("Merge Sorted:", ms([38, 27, 43, 3, 9, 82, 10]))` },
      { title: "5. Quick Sort", language: "python", filename: "quick_sort.py", stdin: "", code: `def qs(a):\n    if len(a) <= 1: return a\n    p = a[-1]\n    return qs([x for x in a[:-1] if x < p]) + [p] + qs([x for x in a[:-1] if x >= p])\nprint("Quick Sorted:", qs([10, 7, 8, 9, 1, 5]))` },
      { title: "6. Binary Search", language: "python", filename: "binary_search.py", stdin: "23", code: `a = [2, 5, 8, 12, 16, 23, 38, 56]\nt = int(input().strip() or 23)\nlo, hi, idx = 0, len(a)-1, -1\nwhile lo <= hi:\n    m = (lo + hi)//2\n    if a[m] == t: idx = m; break\n    elif a[m] < t: lo = m + 1\n    else: hi = m - 1\nprint("Index:", idx)` },
      { title: "7. Stack (LIFO)", language: "python", filename: "stack.py", stdin: "", code: `s = []\nfor x in [10, 20, 30]: s.append(x)\nprint("Stack:", s, "Pop:", s.pop(), "Top:", s[-1])` },
      { title: "8. Queue (FIFO)", language: "python", filename: "queue.py", stdin: "", code: `from collections import deque\nq = deque(["A", "B", "C"])\nprint("Dequeued:", q.popleft(), "Remaining:", list(q))` },
      { title: "9. BST Inorder Traversal", language: "python", filename: "bst.py", stdin: "", code: `class N:\n    def __init__(self,v): self.v=v; self.l=self.r=None\ndef ins(r,v):\n    if not r: return N(v)\n    if v < r.v: r.l = ins(r.l,v)\n    else: r.r = ins(r.r,v)\n    return r\ndef ino(r): return ino(r.l)+[r.v]+ino(r.r) if r else []\nroot=None\nfor x in [50,30,70,20,40,60,80]: root=ins(root,x)\nprint("Inorder:", ino(root))` },
      { title: "10. Graph BFS Traversal", language: "python", filename: "bfs.py", stdin: "", code: `from collections import deque\ng = {'A':['B','C'],'B':['D','E'],'C':['E','F'],'D':['G'],'E':['G'],'F':['G'],'G':[]}\nq, seen, order = deque(['A']), {'A'}, []\nwhile q:\n    u = q.popleft(); order.append(u)\n    for v in g[u]:\n        if v not in seen: seen.add(v); q.append(v)\nprint("BFS:", " -> ".join(order))` }
    ]
  },
  {
    id: "php",
    degree: "BSc CS II",
    semester: "Sem 4",
    title: "PHP Lab",
    shortTitle: "PHP",
    mode: "console",
    defaultLang: "php",
    color: "#494D5F",
    description: "Server-side PHP scripting: arrays, functions, strings, and OOP via free Wandbox API.",
    programs: [
      { title: "1. Hello PHP", language: "php", filename: "hello.php", stdin: "", code: `<?php\necho "Hello from PHP Lab!\\n";\n?>` },
      { title: "2. Sum of Two Numbers", language: "php", filename: "sum.php", stdin: "", code: `<?php\n$a = 15; $b = 25;\necho "Sum = " . ($a + $b) . "\\n";\n?>` },
      { title: "3. Even or Odd", language: "php", filename: "even_odd.php", stdin: "", code: `<?php\n$n = 14;\necho "$n is " . ($n % 2 == 0 ? "Even" : "Odd") . "\\n";\n?>` },
      { title: "4. Factorial Function", language: "php", filename: "fact.php", stdin: "", code: `<?php\nfunction fact($n) { return $n <= 1 ? 1 : $n * fact($n - 1); }\necho "5! = " . fact(5) . "\\n";\n?>` },
      { title: "5. Fibonacci Series", language: "php", filename: "fib.php", stdin: "", code: `<?php\n$a = 0; $b = 1;\nfor ($i = 0; $i < 8; $i++) { echo "$a "; $t = $a + $b; $a = $b; $b = $t; }\necho "\\n";\n?>` },
      { title: "6. Prime Check", language: "php", filename: "prime.php", stdin: "", code: `<?php\nfunction isPrime($n) { if ($n <= 1) return false; for ($i=2;$i*$i<=$n;$i++) if ($n%$i==0) return false; return true; }\necho "29: " . (isPrime(29) ? "Prime" : "Not Prime") . "\\n";\n?>` },
      { title: "7. Indexed Array", language: "php", filename: "arr.php", stdin: "", code: `<?php\n$langs = ["HTML", "CSS", "PHP", "SQL"];\nforeach ($langs as $i => $l) echo ($i+1) . ". $l\\n";\n?>` },
      { title: "8. Associative Array", language: "php", filename: "assoc.php", stdin: "", code: `<?php\n$marks = ["Aarav" => 90, "Priya" => 94, "Karthik" => 86];\nforeach ($marks as $n => $m) echo "$n: $m\\n";\n?>` },
      { title: "9. String Palindrome", language: "php", filename: "pal.php", stdin: "", code: `<?php\n$w = "madam";\necho "$w -> " . ($w === strrev($w) ? "Palindrome" : "Not Palindrome") . "\\n";\n?>` },
      { title: "10. Class & Object", language: "php", filename: "oop.php", stdin: "", code: `<?php\nclass Student { public $name; function __construct($n){$this->name=$n;} function hi(){return "Hi, ".$this->name;} }\necho (new Student("Ananya"))->hi() . "\\n";\n?>` }
    ]
  },
  {
    id: "r",
    degree: "BSc CS III",
    semester: "Sem 5",
    title: "R Lab",
    shortTitle: "R Lab",
    mode: "console",
    defaultLang: "r",
    color: "#8458B3",
    description: "Statistical computing in R: vectors, matrices, data frames, and correlation.",
    programs: [
      { title: "1. Hello R", language: "r", filename: "hello.R", stdin: "", code: `cat("Welcome to R Programming Lab!\\n")` },
      { title: "2. Mean, Median & SD", language: "r", filename: "stats.R", stdin: "", code: `m <- c(78, 85, 92, 88, 76, 95)\ncat("Mean:", mean(m), "Median:", median(m), "SD:", round(sd(m),2), "\\n")` },
      { title: "3. Summary Function", language: "r", filename: "summary.R", stdin: "", code: `x <- c(12, 45, 23, 67, 89, 34)\nprint(summary(x))` },
      { title: "4. Matrix Operations", language: "r", filename: "matrix.R", stdin: "", code: `A <- matrix(c(1,2,3,4), nrow=2)\nB <- matrix(c(5,6,7,8), nrow=2)\nprint(A + B)\nprint(A %*% B)` },
      { title: "5. Data Frame", language: "r", filename: "df.R", stdin: "", code: `df <- data.frame(Name=c("Aarav","Priya","Rohan"), Mark=c(88,94,79))\nprint(df)\ncat("Avg:", mean(df$Mark), "\\n")` },
      { title: "6. Factorial Function", language: "r", filename: "fact.R", stdin: "", code: `fact <- function(n) if (n<=1) 1 else n*fact(n-1)\ncat("5! =", fact(5), "\\n")` },
      { title: "7. Fibonacci Series", language: "r", filename: "fib.R", stdin: "", code: `f <- numeric(8); f[1]<-0; f[2]<-1\nfor(i in 3:8) f[i]<-f[i-1]+f[i-2]\nprint(f)` },
      { title: "8. Even / Odd Filter", language: "r", filename: "filter.R", stdin: "", code: `n <- 1:12\ncat("Even:", n[n%%2==0], "\\n")\ncat("Odd:", n[n%%2!=0], "\\n")` },
      { title: "9. Sorting Vector", language: "r", filename: "sort.R", stdin: "", code: `v <- c(42, 11, 78, 5, 29)\ncat("Asc:", sort(v), "\\nDesc:", sort(v, decreasing=TRUE), "\\n")` },
      { title: "10. Linear Correlation", language: "r", filename: "cor.R", stdin: "", code: `h <- c(1,2,3,4,5); s <- c(52,61,70,82,91)\ncat("Correlation:", round(cor(h,s),4), "\\n")` }
    ]
  },
  {
    id: "sql",
    degree: "BSc CS III",
    semester: "Sem 6",
    title: "SQL Lab",
    shortTitle: "SQL",
    mode: "sql",
    defaultLang: "sql",
    color: "#494D5F",
    description: "Real SQLite query execution on normalized college tables with table output.",
    programs: [
      { title: "1. Select All Students", language: "sql", filename: "01_all.sql", stdin: "", code: `SELECT * FROM college_students ORDER BY cgpa DESC;` },
      { title: "2. Filter by Class", language: "sql", filename: "02_where.sql", stdin: "", code: `SELECT roll_no, name, cgpa FROM college_students WHERE class_name = 'BSc CS III';` },
      { title: "3. Top Performers (> 8.5)", language: "sql", filename: "03_top.sql", stdin: "", code: `SELECT name, class_name, cgpa FROM college_students WHERE cgpa > 8.5 ORDER BY cgpa DESC;` },
      { title: "4. GROUP BY Class", language: "sql", filename: "04_group.sql", stdin: "", code: `SELECT class_name, COUNT(*) AS total, ROUND(AVG(cgpa),2) AS avg_cgpa FROM college_students GROUP BY class_name;` },
      { title: "5. DISTINCT Classes", language: "sql", filename: "05_distinct.sql", stdin: "", code: `SELECT DISTINCT class_name FROM college_students ORDER BY class_name;` },
      { title: "6. LIKE Pattern", language: "sql", filename: "06_like.sql", stdin: "", code: `SELECT roll_no, name, city FROM college_students WHERE name LIKE 'A%';` },
      { title: "7. BETWEEN Range", language: "sql", filename: "07_between.sql", stdin: "", code: `SELECT name, cgpa FROM college_students WHERE cgpa BETWEEN 8.0 AND 9.0;` },
      { title: "8. INNER JOIN 3 Tables", language: "sql", filename: "08_join.sql", stdin: "", code: `SELECT s.name, c.title, e.grade FROM college_students s INNER JOIN college_enrollments e ON s.id = e.student_id INNER JOIN college_courses c ON c.id = e.course_id;` },
      { title: "9. MIN / MAX / AVG", language: "sql", filename: "09_agg.sql", stdin: "", code: `SELECT MIN(cgpa) AS min_c, MAX(cgpa) AS max_c, ROUND(AVG(cgpa),2) AS avg_c FROM college_students;` },
      { title: "10. Courses List", language: "sql", filename: "10_courses.sql", stdin: "", code: `SELECT * FROM college_courses ORDER BY credits DESC;` }
    ]
  },
  {
    id: "bash",
    degree: "MSc CS I",
    semester: "Sem 1",
    title: "Linux Bash Lab",
    shortTitle: "Linux Bash",
    mode: "bash",
    defaultLang: "bash",
    color: "#8458B3",
    description: "Shell scripting terminal running real Bash scripts via free Wandbox API.",
    programs: [
      { title: "1. Hello Bash", language: "bash", filename: "hello.sh", stdin: "", code: `#!/bin/bash\necho "Welcome to Linux Bash Lab!"` },
      { title: "2. Variables", language: "bash", filename: "vars.sh", stdin: "", code: `#!/bin/bash\nNAME="CampusVLab"\necho "Lab: $NAME"` },
      { title: "3. Sum of Two Numbers", language: "bash", filename: "sum.sh", stdin: "", code: `#!/bin/bash\na=15; b=27\necho "Sum = $((a + b))"` },
      { title: "4. Even or Odd", language: "bash", filename: "even_odd.sh", stdin: "", code: `#!/bin/bash\nn=18\nif [ $((n % 2)) -eq 0 ]; then echo "$n is Even"; else echo "$n is Odd"; fi` },
      { title: "5. For Loop", language: "bash", filename: "loop.sh", stdin: "", code: `#!/bin/bash\nfor i in 1 2 3 4 5; do echo "Item $i"; done` },
      { title: "6. Factorial Script", language: "bash", filename: "fact.sh", stdin: "", code: `#!/bin/bash\nn=5; f=1\nfor ((i=2;i<=n;i++)); do f=$((f*i)); done\necho "$n! = $f"` },
      { title: "7. Fibonacci Series", language: "bash", filename: "fib.sh", stdin: "", code: `#!/bin/bash\na=0; b=1\nfor i in 1 2 3 4 5 6 7 8; do echo -n "$a "; fn=$((a+b)); a=$b; b=$fn; done\necho ""` },
      { title: "8. String Length", language: "bash", filename: "strlen.sh", stdin: "", code: `#!/bin/bash\nS="VirtualLab"\necho "Length: ${"${#S}"}"` },
      { title: "9. Function Example", language: "bash", filename: "func.sh", stdin: "", code: `#!/bin/bash\ngreet() { echo "Hello, $1!"; }\ngreet "MSc CS"` },
      { title: "10. Array Loop", language: "bash", filename: "arr.sh", stdin: "", code: `#!/bin/bash\nlang=("Bash" "Python" "SQL" "Java")\nfor x in "${"${lang[@]}"}"; do echo "- $x"; done` }
    ]
  },
  {
    id: "fullstack",
    degree: "MSc CS I",
    semester: "Sem 2",
    title: "Fullstack Lab",
    shortTitle: "Fullstack",
    mode: "web",
    defaultLang: "html",
    color: "#494D5F",
    description: "Interactive HTML, CSS, JavaScript & REST UI widgets with live browser preview.",
    programs: [
      { title: "1. Counter App", language: "html", filename: "counter.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{display:grid;place-items:center;height:90vh;background:#E5EAF5;font-family:sans-serif;}.b{background:#fff;padding:24px;border-radius:12px;text-align:center;}button{padding:8px 16px;margin:4px;border:none;border-radius:8px;background:#8458B3;color:#fff;cursor:pointer;}</style></head><body><div class="b"><h1 id="n">0</h1><button onclick="n.textContent=++c">+1</button><button onclick="n.textContent=--c">-1</button><button onclick="c=0;n.textContent=0">Reset</button></div><script>let c=0;</script></body></html>` },
      { title: "2. Todo List App", language: "html", filename: "todo.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{font-family:sans-serif;background:#E5EAF5;padding:24px;}.app{max-width:340px;margin:auto;background:#fff;padding:18px;border-radius:12px;}input{padding:8px;width:70%;}button{padding:8px 12px;background:#8458B3;color:#fff;border:none;border-radius:6px;}li{padding:6px 0;border-bottom:1px solid #eee;cursor:pointer;}</style></head><body><div class="app"><h3>Todo List</h3><input id="inp" placeholder="Task"><button onclick="add()">Add</button><ul id="list"></ul></div><script>function add(){const v=inp.value.trim();if(!v)return;const li=document.createElement('li');li.textContent=v;li.onclick=()=>li.remove();list.appendChild(li);inp.value='';}</script></body></html>` },
      { title: "3. Live Search Filter", language: "html", filename: "search.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{font-family:sans-serif;background:#E5EAF5;padding:24px;}.card{max-width:320px;margin:auto;background:#fff;padding:18px;border-radius:12px;}input{width:100%;padding:8px;box-sizing:border-box;}</style></head><body><div class="card"><h3>Filter Stack</h3><input id="q" oninput="f()" placeholder="Type..."><ul id="ul"></ul></div><script>const xs=['React','Vite','Express','SQLite','Tailwind','Wandbox'];function f(){ul.innerHTML=xs.filter(x=>x.toLowerCase().includes(q.value.toLowerCase())).map(x=>'<li>'+x+'</li>').join('');}f();</script></body></html>` },
      { title: "4. Form Validation", language: "html", filename: "login.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{display:grid;place-items:center;height:90vh;background:#E5EAF5;font-family:sans-serif;}form{background:#fff;padding:20px;border-radius:12px;width:270px;}input,button{width:100%;padding:8px;margin:6px 0;box-sizing:border-box;}button{background:#8458B3;color:#fff;border:none;border-radius:6px;}</style></head><body><form onsubmit="event.preventDefault();m.textContent=p.value.length>=6?'Valid!':'Min 6 chars';"><h3>Login Check</h3><input type="email" required placeholder="Email"><input id="p" type="password" required placeholder="Password"><button>Verify</button><p id="m"></p></form></body></html>` },
      { title: "5. JSON API Mock UI", language: "html", filename: "json.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{font-family:sans-serif;padding:20px;background:#E5EAF5;}.r{background:#fff;padding:10px;border-radius:8px;margin:6px 0;border-left:4px solid #8458B3;}</style></head><body><h3>Mock /api/users</h3><div id="o"></div><script>o.innerHTML=[{n:'Aarav',r:'Student'},{n:'Dr. Meera',r:'Staff'}].map(u=>'<div class="r"><b>'+u.n+'</b> — '+u.r+'</div>').join('');</script></body></html>` },
      { title: "6. Theme Toggle", language: "html", filename: "theme.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{font-family:sans-serif;text-align:center;padding:50px;}body.d{background:#494D5F;color:#E5EAF5;}button{padding:10px 18px;border:none;border-radius:99px;background:#8458B3;color:#fff;cursor:pointer;}</style></head><body><h2>Light / Dark Mode</h2><button onclick="document.body.classList.toggle('d')">Toggle</button></body></html>` },
      { title: "7. Digital Clock", language: "html", filename: "clock.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{display:grid;place-items:center;height:90vh;background:#494D5F;color:#A0D2EB;font:700 34px monospace;}</style></head><body><div id="c"></div><script>setInterval(()=>c.textContent=new Date().toLocaleTimeString(),250);</script></body></html>` },
      { title: "8. Tab Switcher", language: "html", filename: "tabs.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{font-family:sans-serif;padding:20px;background:#E5EAF5;}button{padding:8px 14px;border:none;background:#D0BDF4;margin-right:4px;border-radius:6px;}#p{background:#fff;padding:18px;margin-top:10px;border-radius:8px;}</style></head><body><button onclick="p.textContent='Client: React'">Client</button><button onclick="p.textContent='Server: Express'">Server</button><button onclick="p.textContent='DB: SQLite'">DB</button><div id="p">Client: React</div></body></html>` },
      { title: "9. Responsive Cards", language: "html", filename: "cards.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{font-family:sans-serif;background:#E5EAF5;padding:20px;}.g{display:flex;gap:10px;flex-wrap:wrap;}.c{flex:1;min-width:110px;background:#fff;padding:14px;border-radius:10px;border-top:4px solid #8458B3;}</style></head><body><div class="g"><div class="c"><b>UI</b><p>React</p></div><div class="c"><b>API</b><p>Node.js</p></div><div class="c"><b>DB</b><p>SQLite</p></div></div></body></html>` },
      { title: "10. Mini Calculator", language: "html", filename: "calc.html", stdin: "", code: `<!DOCTYPE html><html><head><style>body{display:grid;place-items:center;height:90vh;background:#E5EAF5;font-family:sans-serif;}.b{background:#fff;padding:20px;border-radius:12px;}input{width:70px;padding:6px;}button{padding:6px 12px;background:#8458B3;color:#fff;border:none;border-radius:6px;}</style></head><body><div class="b"><input id="a" type="number" value="10"> + <input id="b" type="number" value="20"> <button onclick="r.textContent='= '+(+a.value + +b.value)">Calc</button> <b id="r"></b></div></body></html>` }
    ]
  },
  {
    id: "aiml",
    degree: "MSc CS II",
    semester: "Sem 3",
    title: "AI & ML Lab",
    shortTitle: "AI & ML",
    mode: "console",
    defaultLang: "python",
    color: "#8458B3",
    description: "Pure-Python ML & AI algorithms: regression, KNN, perceptron, K-Means, metrics, softmax.",
    programs: [
      { title: "1. Mean, Variance & SD", language: "python", filename: "stats.py", stdin: "", code: `import math\nd = [12, 15, 18, 22, 25, 30]\nm = sum(d)/len(d)\nv = sum((x-m)**2 for x in d)/len(d)\nprint(f"Mean={m:.2f} Var={v:.2f} SD={math.sqrt(v):.2f}")` },
      { title: "2. Linear Regression", language: "python", filename: "linreg.py", stdin: "", code: `x=[1,2,3,4,5]; y=[2,4,5,4,5]\nmx,my=sum(x)/5,sum(y)/5\nm=sum((a-mx)*(b-my) for a,b in zip(x,y))/sum((a-mx)**2 for a in x)\nb=my-m*mx\nprint(f"y={m:.2f}x+{b:.2f}, pred(6)={m*6+b:.2f}")` },
      { title: "3. Sigmoid Activation", language: "python", filename: "sigmoid.py", stdin: "", code: `import math\ns=lambda z:1/(1+math.exp(-z))\nfor z in [-3,-1,0,1,3]: print(f"sig({z})={s(z):.4f}")` },
      { title: "4. Distance Metrics", language: "python", filename: "dist.py", stdin: "", code: `import math\np,q=(1,2),(4,6)\nprint(f"Euclidean={math.dist(p,q):.2f}, Manhattan={sum(abs(a-b) for a,b in zip(p,q))}")` },
      { title: "5. KNN Classifier", language: "python", filename: "knn.py", stdin: "", code: `import math\npts=[((1,2),'A'),((2,3),'A'),((8,8),'B'),((9,7),'B')]\nq=(2,2)\ntop=sorted((math.dist(q,p),l) for p,l in pts)[:3]\nprint("Top3:", top, "Pred:", max(set(l for _,l in top), key=lambda x:[l for _,l in top].count(x)))` },
      { title: "6. AND Gate Perceptron", language: "python", filename: "perceptron.py", stdin: "", code: `for x1,x2 in [(0,0),(0,1),(1,0),(1,1)]:\n    print(f"({x1},{x2}) -> {1 if (x1+x2-1.5)>=0 else 0}")` },
      { title: "7. Min-Max Scaling", language: "python", filename: "scale.py", stdin: "", code: `d=[10,20,30,40,50]; lo,hi=min(d),max(d)\nprint([(x-lo)/(hi-lo) for x in d])` },
      { title: "8. Classification Metrics", language: "python", filename: "metrics.py", stdin: "", code: `tp,fp,tn,fn=42,6,48,4\nprint(f"Acc={(tp+tn)/(tp+fp+tn+fn):.3f} Prec={tp/(tp+fp):.3f} Rec={tp/(tp+fn):.3f}")` },
      { title: "9. 1D K-Means", language: "python", filename: "kmeans.py", stdin: "", code: `pts=[2,3,4,15,16,18]; c1,c2=2.0,15.0\nfor _ in range(5):\n    g1=[p for p in pts if abs(p-c1)<=abs(p-c2)]\n    g2=[p for p in pts if abs(p-c1)>abs(p-c2)]\n    c1,c2=sum(g1)/len(g1),sum(g2)/len(g2)\nprint("C1:",g1,round(c1,2),"C2:",g2,round(c2,2))` },
      { title: "10. Softmax Function", language: "python", filename: "softmax.py", stdin: "", code: `import math\nz=[2.0,1.0,0.1]; e=[math.exp(v) for v in z]; s=sum(e)\nprint([round(v/s,4) for v in e])` }
    ]
  },
  {
    id: "mp8085",
    degree: "MSc CS II",
    semester: "Sem 4",
    title: "Microprocessor 8085 Lab",
    shortTitle: "MP 8085",
    mode: "8085",
    defaultLang: "asm8085",
    color: "#494D5F",
    description: "Interactive Intel 8085 simulator with live Registers, Flags, Memory & Step execution.",
    programs: [
      { title: "1. Add Two 8-bit Numbers", language: "asm8085", filename: "add8.asm", stdin: "", code: `MVI A, 25\nMVI B, 17\nADD B\nSTA 2050\nHLT` },
      { title: "2. Subtract Two Numbers", language: "asm8085", filename: "sub8.asm", stdin: "", code: `MVI A, 45\nMVI B, 12\nSUB B\nSTA 2051\nHLT` },
      { title: "3. Load & Move", language: "asm8085", filename: "mov.asm", stdin: "", code: `MVI A, 0A\nMOV B, A\nMOV C, B\nINR C\nSTA 2000\nHLT` },
      { title: "4. 1's Complement", language: "asm8085", filename: "cma.asm", stdin: "", code: `MVI A, 55\nCMA\nSTA 2052\nHLT` },
      { title: "5. 2's Complement", language: "asm8085", filename: "twos.asm", stdin: "", code: `MVI A, 05\nCMA\nINR A\nSTA 2053\nHLT` },
      { title: "6. Logical AND", language: "asm8085", filename: "and.asm", stdin: "", code: `MVI A, 0F\nMVI B, 3A\nANA B\nSTA 2054\nHLT` },
      { title: "7. Logical OR", language: "asm8085", filename: "or.asm", stdin: "", code: `MVI A, 05\nMVI B, 0A\nORA B\nSTA 2055\nHLT` },
      { title: "8. XOR Clear A", language: "asm8085", filename: "xra.asm", stdin: "", code: `MVI A, 77\nXRA A\nSTA 2056\nHLT` },
      { title: "9. Swap A & B", language: "asm8085", filename: "swap.asm", stdin: "", code: `MVI A, 11\nMVI B, 22\nMOV C, A\nMOV A, B\nMOV B, C\nHLT` },
      { title: "10. INR & DCR Demo", language: "asm8085", filename: "inr.asm", stdin: "", code: `MVI B, 09\nINR B\nMVI C, 05\nDCR C\nMOV A, B\nADD C\nSTA 2060\nHLT` }
    ]
  }
];

module.exports = { CLASSES, LABS };
