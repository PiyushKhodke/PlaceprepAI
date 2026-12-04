---
title: "Cognizant GenC Interview Experience — CSE 2024"
company: "Cognizant"
role: "Programmer Analyst Trainee"
topic: "interview_experience"
year: 2024
sourceType: "interview_experience"
---

# Cognizant GenC Interview Experience — CSE 2024

## Candidate Profile
- Branch: Computer Science
- CGPA: 7.9
- Campus: Tier-2 college, West Bengal
- Offer: Cognizant GenC (4 LPA)

## Selection Process
1. AMCAT Online Test
2. Technical Interview
3. HR Interview

---

## Round 1: AMCAT Online Test (90 minutes)
- **Quant**: 25 questions — percentage, ratio, time & work, permutation.
- **English**: 25 questions — vocabulary, grammar, comprehension.
- **Logical**: 24 questions — blood relations, data sufficiency, critical reasoning.
- **Computer Science**: 24 questions — OS, DBMS, networking, OOP, data structures.

Important CS topics frequently asked:
- Stack vs Queue operations
- B-tree vs Binary search tree
- HTTP vs HTTPS
- Inner join vs outer join
- Virtual memory, paging, segmentation

---

## Round 2: Technical Interview (40 minutes)

1. **Write a program to find duplicates in an array.**
```python
def find_duplicates(arr):
    seen, dups = set(), set()
    for x in arr:
        if x in seen: dups.add(x)
        else: seen.add(x)
    return list(dups)
# Time: O(n), Space: O(n)
```

2. **What is inheritance? Types of inheritance in Java?**
   - Single, Multi-level, Hierarchical, Multiple (through interfaces), Hybrid.
   Java doesn't support multiple class inheritance directly to avoid the diamond problem.

3. **Explain the concept of exception handling.**
   Try-catch-finally blocks. Checked exceptions (compile-time) vs unchecked (runtime). throw vs throws.

4. **What are the ACID properties?**
   - Atomicity: all or nothing.
   - Consistency: DB goes from one valid state to another.
   - Isolation: concurrent transactions don't interfere.
   - Durability: committed transactions persist.

5. **What is virtual memory?**
   Technique allowing execution of processes not fully loaded in RAM. Uses paging to swap pages in/out of disk (swap space). Allows larger logical address space than physical RAM.

6. **Explain the OSI vs TCP/IP model.**
   OSI: 7 layers (theoretical). TCP/IP: 4 layers (practical). HTTP is at Application layer; TCP at Transport; IP at Internet (Network).

7. **Difference between compile-time and runtime errors.**
   Compile-time: syntax errors caught by compiler (e.g., missing semicolon). Runtime: errors during execution (e.g., NullPointerException, divide by zero).

8. **What is Big O notation? What is the time complexity of bubble sort?**
   Big O describes worst-case time growth. Bubble sort: O(n²) worst and average case.

9. **Have you used Git? Explain branching.**
   Git is a distributed VCS. Branches let you develop features in isolation. `git branch feature-x` creates a new branch; `git merge` integrates changes.

**Outcome**: Moved to HR.

---

## Round 3: HR Interview (15 minutes)
1. Walk me through your resume.
2. What motivates you?
3. How do you handle criticism?
4. Where do you see yourself in 3 years?
5. Are you okay with Cognizant's 18-month service agreement?

**Result**: Offer received (GenC Programmer Analyst Trainee, 4 LPA).

---

## Preparation Tips
- AMCAT is crucial — practice separately for each section.
- Cognizant values DBMS knowledge heavily — revise all normal forms and joins.
- Know your resume thoroughly; every line is fair game.
- GenC Pro track (higher package) requires a stronger coding performance.
