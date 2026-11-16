# AI for Engineers, Short 3: Split the unsplittable

**Format:** vertical 1080 × 1920, about 60 s, one idea.
**Idea:** data that no straight line can split often becomes splittable after lifting it into a higher dimension. The kernel trick gets the benefit of that lift without ever computing it.
**Shape:** problem in 1D, lift, problem in 2D, lift and tilt, the boundary comes back as a circle, the trick, the payoff, sign-off.

| # | Time | On screen | Voiceover |
|---|---|---|---|
| 1 | 0:00 | Cover: "The kernel trick" | Some data can't be split with a straight line. Unless you add a dimension. |
| 2 | 0:05 | Points on a line: gold in the middle, blue on both sides; a cut slides and fails | Here are two classes on a line. Gold in the middle, blue on both sides. No single cut separates them. |
| 3 | 0:12 | Each point rises to height x²; one straight line now splits them | Now give every point a second number: its value squared. Suddenly one straight line does the job. |
| 4 | 0:19 | 2D: gold inside a ring of blue; a line turns and fails | Same story in two dimensions. Gold inside a ring of blue. No straight line works. |
| 5 | 0:25 | Points lift by distance from the centre; tilt to side view; a flat sheet slides between | Lift each point by its distance from the centre. Gold stays low, blue rises, and a flat sheet slides between them. |
| 6 | 0:33 | Tilt back to top view; the sheet becomes a gold circle | Look from above again, and that flat cut is a circle. A curved boundary, from a straight one. |
| 7 | 0:40 | "SVM only needs a · b" | Here's the trick. A support vector machine only ever needs dot products between points. |
| 8 | 0:46 | k(a, b) = (a · b)² equals lift(a) · lift(b); "never build the lift" | A kernel computes that lifted dot product straight from the original numbers, so you never build the new dimensions. |
| 9 | 0:54 | Gaussian kernel; "infinitely many dimensions" | Some kernels act like infinitely many dimensions, for the price of one small formula. |
| 10 | 1:01 | End card: AI for Engineers, PRAISe Lab | Follow for more AI, explained in under a minute. |

## Fact check

- **1D lift.** With x → (x, x²), points with |x| < 1 sit below the line y = 1 and points with |x| > 1.4 sit above it, so one straight line separates them.
- **2D lift.** With (x, y) → (x, y, x² + y²), a horizontal plane z = c separates the inner and outer classes; seen from above, that plane's cut is the circle x² + y² = c.
- **Dot products only.** The SVM's dual problem and its decision function use the data only through dot products xᵢ · xⱼ, so any kernel k(xᵢ, xⱼ) can replace them (lectures 3 and 4).
- **Polynomial kernel.** For 2D points, (a · b)² = φ(a) · φ(b) with φ(x) = (x₁², √2 x₁x₂, x₂²), a 3D lift computed without building it.
- **Gaussian (RBF) kernel.** k(a, b) = exp(−γ‖a − b‖²) corresponds to an infinite-dimensional feature space.
