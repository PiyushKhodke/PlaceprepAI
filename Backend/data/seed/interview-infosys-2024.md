---
title: "Infosys InfyTQ Interview Experience — ECE 2024"
company: "Infosys"
role: "Systems Engineer"
topic: "interview_experience"
year: 2024
sourceType: "interview_experience"
---

# Infosys InfyTQ Interview Experience — ECE 2024

## Candidate Profile
- Branch: Electronics & Communication Engineering
- CGPA: 7.8
- Campus: Tier-2 college, Tamil Nadu
- Offer: Infosys Systems Engineer (Package: 3.6 LPA)

## Selection Process Overview
1. InfyTQ Certification (Prerequisite)
2. Online Test (HackerEarth)
3. Technical Interview
4. HR Interview

---

## Round 1: InfyTQ Certification
Infosys requires candidates to complete InfyTQ platform certifications before appearing for interviews. Modules include Java, Python, DBMS, Data Structures.

Score requirement: 65%+ to be eligible.

---

## Round 2: Online Test
- Aptitude: 15 questions (25 min) — Number series, permutations, work problems.
- Verbal: 10 questions (10 min) — Synonyms, antonyms, reading comprehension.
- Reasoning: 10 questions (20 min) — Puzzles, syllogisms.
- Coding: 2 questions (45 min) — Easy-level problems.

**Coding Q1**: Print all prime numbers between 1 and N.
**Coding Q2**: Given a linked list, detect and remove a cycle.

---

## Round 3: Technical Interview (40 minutes)

**Questions Asked:**

1. **Explain your InfyTQ certification preparation.**

2. **Write a Java program to reverse a string without using built-in functions.**
```java
String reverse(String s) {
  StringBuilder sb = new StringBuilder();
  for (int i = s.length()-1; i >= 0; i--)
    sb.append(s.charAt(i));
  return sb.toString();
}
```

3. **What is polymorphism? Give an example.**
   Method overloading (compile-time) and method overriding (runtime).

4. **What is the difference between HashMap and Hashtable?**
   HashMap: not synchronized, allows null key. Hashtable: synchronized, no null key. Use ConcurrentHashMap for thread-safe ops.

5. **Explain SQL joins with examples.**
   - INNER JOIN: matching rows from both tables.
   - LEFT JOIN: all rows from left, matched from right (null if no match).
   - RIGHT JOIN: opposite of LEFT.
   - FULL OUTER JOIN: all rows, null where no match.

6. **What is a primary key vs foreign key?**
   PK: uniquely identifies a row, cannot be null. FK: references PK of another table, enforces referential integrity.

7. **Explain the OSI model layers.**
   7 layers: Physical, Data Link, Network, Transport, Session, Presentation, Application.
   Mnemonic: "Please Do Not Throw Sausage Pizza Away".

8. **What is a semaphore?**
   A synchronization primitive with a counter. Binary semaphore (0/1) acts like mutex. Counting semaphore allows N simultaneous accesses.

9. **What sorting algorithm would you use for a nearly sorted array? Why?**
   Insertion sort — O(n) best case for nearly sorted data, low overhead.

10. **What is the time complexity of binary search?** O(log n).

**Outcome**: Cleared technical.

---

## Round 4: HR Interview (20 minutes)

1. Why Infosys?
2. Are you comfortable with any technology stack? (Infosys trains freshers on their stack)
3. Describe yourself in 3 words.
4. Tell me about a time you failed and what you learned.
5. Are you okay with bond/service agreement?

**Result**: Offer letter received (Systems Engineer, 3.6 LPA).

---

## Key Tips
- Complete InfyTQ Python + Java certifications early — they are a prerequisite.
- Focus on Core Java OOP, SQL, and basic DS&A.
- Infosys values attitude and learnability over deep technical expertise for fresher roles.
- Mention any open-source contributions or personal projects.
