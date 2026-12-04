---
title: "Amazon SDE Intern Interview Experience — CSE 2024"
company: "Amazon"
role: "SDE Intern"
topic: "interview_experience"
year: 2024
sourceType: "interview_experience"
---

# Amazon SDE Intern Interview Experience — CSE 2024

## Candidate Profile
- Branch: Computer Science
- CGPA: 9.1
- Campus: NIT Surathkal
- Offer: Amazon SDE Intern (₹90k/month stipend)

## Selection Process
1. Online Assessment (OA) — HireVue
2. Technical Interview Round 1
3. Technical Interview Round 2

---

## Round 1: Online Assessment
- **Duration**: 105 minutes
- **Questions**: 2 coding problems

**Problem 1** (Medium): Given an array of meeting time intervals, find the minimum number of conference rooms required.
- Approach: Sort by start time; use a min-heap for end times; heap size = rooms needed. O(n log n).

**Problem 2** (Medium-Hard): Given a string s, return the minimum number of cuts needed to partition s into palindromic substrings.
- Approach: DP with palindrome precomputation. O(n²).

---

## Round 2: Technical Interview Round 1 (60 minutes)

**Data Structures & Algorithms:**

1. **Given a binary tree, find the right side view.**
   Use BFS. For each level, store the last node's value.
   ```python
   def rightSideView(root):
       if not root: return []
       result, queue = [], [root]
       while queue:
           result.append(queue[-1].val)
           queue = [child for node in queue
                    for child in [node.left, node.right] if child]
       return result
   ```

2. **Design a stack that supports getMin() in O(1).**
   Use an auxiliary stack to track minimums. Push to min-stack if new value <= current min.

3. **Explain the time complexity of your solution to the OA problems.**

**System Design Basics:**

4. **Design a URL shortener. What components would you need?**
   - Hash function (MD5/Base62 encoding of auto-incremented ID)
   - Database to store mappings (Redis cache for hot URLs)
   - Load balancer for high traffic
   - Analytics service for click tracking

5. **What is consistent hashing and why is it used in distributed systems?**
   Minimizes remapping when nodes are added/removed. Used in distributed caches (Memcached), load balancers.

**Amazon Leadership Principles:**

6. **Tell me about a time you delivered results despite ambiguity.**
7. **Describe a situation where you disagreed with a team member and how you handled it.**

---

## Round 3: Technical Interview Round 2 (60 minutes)

1. **Implement LRU Cache with O(1) get and put.**
   Use HashMap + Doubly Linked List. HashMap for O(1) lookup; DLL for O(1) insertion/deletion.

2. **Given a graph, find the number of connected components.**
   DFS/BFS or Union-Find. O(V + E).

3. **Explain dynamic programming with an example.**
   Overlapping subproblems + optimal substructure. Example: Fibonacci with memoization.

4. **What is a segment tree? When would you use it?**
   Tree data structure for range queries (sum, min, max). O(log n) query and update. Used when array is mutable.

5. **Bar raiser question: Tell me about your most challenging technical project.**

**Result**: Offer extended.

---

## Key Amazon Interview Tips
- Amazon focuses heavily on Leadership Principles — prepare 2–3 STAR stories per principle.
- Important LPs for internship: Customer Obsession, Deliver Results, Learn and Be Curious, Dive Deep.
- Practice medium-hard LeetCode problems, especially graphs, DP, and sliding window.
- For system design: scale estimates, DB choice (SQL vs NoSQL), caching strategy.
