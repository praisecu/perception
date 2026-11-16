"""AI for Engineers, short 3: "Split the unsplittable" (the kernel trick).

Render: manim -qh --format mp4 ai_kernel.py Kernel
"""
import json

import numpy as np

from short_style import *
from short_style import HERE

SHORT = HERE / "out" / "ai4engg" / "03-kernel-trick"
VOICE = json.loads((SHORT / "voice_lines.json").read_text())
L = {int(k): v for k, v in VOICE["start"].items()}
D = {int(k): v for k, v in VOICE["dur"].items()}
END = VOICE["duration"]
BG = "#10110E"

rng = np.random.default_rng(11)
X_GOLD = np.sort(rng.uniform(-0.9, 0.9, 6))
X_BLUE = np.concatenate([rng.uniform(-2.5, -1.45, 4), rng.uniform(1.45, 2.5, 4)])


def ring(n, r0, r1):
    a = rng.uniform(0, 2 * np.pi, n)
    r = np.sqrt(rng.uniform(r0 ** 2, r1 ** 2, n))
    return np.stack([r * np.cos(a), r * np.sin(a)], 1)


P_GOLD = ring(14, 0.0, 0.95)
P_BLUE = ring(24, 1.5, 2.3)


def gdot(p, r=0.13):
    return Dot(p, radius=r, color=GOLD).set_stroke(INK, 2)


def bdot(p, r=0.13):
    return Dot(p, radius=r, color=BLUE).set_stroke(INK, 2)


class Kernel(Scene):
    def until(self, t):
        dt = t - self.renderer.time
        if dt > 1 / 30:
            self.wait(dt)
        elif dt < -0.3:
            print(f"[sync] {-dt:.2f} s late for t={t:.2f}")

    def construct(self):
        self.add(grid_bg())
        self.add_foreground_mobject(header_bar())

        # ---------- Cover ----------
        k = kicker("AI for Engineers · Short 3", 30)
        t1 = title("The kernel", 104, HEADING)
        t2 = title("trick", 140, GOLD)
        sub = body("split the unsplittable", 40)
        demo = VGroup(*[gdot([p[0] * 0.8, p[1] * 0.8, 0], 0.1) for p in P_GOLD],
                      *[bdot([p[0] * 0.8, p[1] * 0.8, 0], 0.1) for p in P_BLUE])
        circ = Circle(radius=1.25 * 0.8).set_stroke(GOLD, 4)
        cov_demo = VGroup(demo, circ)
        cov = VGroup(k, t1, t2, sub, cov_demo).arrange(DOWN, buff=0.45).move_to(DOWN * 0.3)
        cov_demo.shift(DOWN * 0.4)
        self.play(FadeIn(k, shift=UP * 0.2), FadeIn(t1, shift=UP * 0.3), FadeIn(t2, shift=UP * 0.3), run_time=0.7)
        self.play(FadeIn(sub, shift=UP * 0.2), LaggedStart(*[FadeIn(d, scale=0.5) for d in demo], lag_ratio=0.03), run_time=1.0)
        self.play(Create(circ), run_time=0.7)
        self.until(L[2] - 0.5)
        self.play(FadeOut(cov, shift=UP * 0.3), run_time=0.5)

        # ---------- 1D: no single cut ----------
        SX, base = 1.6, -0.6
        cap = say("Two classes on a line", 54).move_to(UP * 5.4)
        axis = Line([-4.4, base, 0], [4.4, base, 0]).set_stroke(MUTED, 4)
        g1 = VGroup(*[gdot([x * SX, base, 0]) for x in X_GOLD])
        b1 = VGroup(*[bdot([x * SX, base, 0]) for x in X_BLUE])
        self.play(Write(cap), Create(axis), run_time=0.6)
        self.play(LaggedStart(*[FadeIn(d, scale=0.5) for d in [*b1, *g1]], lag_ratio=0.05), run_time=0.9)
        self.until(L[2] + 0.55 * D[2])
        cut = DashedLine([-3.6, base - 1.2, 0], [-3.6, base + 1.2, 0], dash_length=0.12).set_stroke(RED, 4)
        self.play(FadeIn(cut), run_time=0.2)
        self.play(cut.animate.shift(RIGHT * 7.2), run_time=1.8, rate_func=there_and_back_with_pause)
        no = say("No single cut works", 46, RED).move_to(DOWN * 2.6)
        self.play(FadeOut(cut), FadeIn(no, shift=UP * 0.2), run_time=0.5)
        self.until(L[3])

        # ---------- 1D lift: x -> (x, x²) ----------
        KY, base2 = 0.75, -3.4
        cap3 = say("Add a second number: x²", 54).move_to(cap)
        fit(cap3, 8.4)
        self.play(FadeTransform(cap, cap3), FadeOut(no), VGroup(axis, g1, b1).animate.shift(DOWN * (base - base2)), run_time=0.7)
        para = ParametricFunction(lambda t: np.array([t * SX, base2 + t * t * KY, 0]), t_range=[-2.65, 2.65]).set_stroke(MUTED, 3, 0.6)
        lab = mono("x → (x, x²)", 34, INK).move_to(UP * 4.1)
        self.play(Create(para), FadeIn(lab), *[d.animate.move_to([x * SX, base2 + x * x * KY, 0]) for d, x in zip(g1, X_GOLD)],
                  *[d.animate.move_to([x * SX, base2 + x * x * KY, 0]) for d, x in zip(b1, X_BLUE)], run_time=1.6)
        y_split = base2 + 1.35 * KY
        split = Line([-4.4, y_split, 0], [4.4, y_split, 0]).set_stroke(GOLD, 6)
        ok = hand("one straight line", 56, GOLD).next_to(split, UP, buff=0.25).shift(RIGHT * 1.6)
        self.until(L[3] + 0.55 * D[3])
        self.play(Create(split), Write(ok), run_time=0.9)
        self.until(L[4] - 0.4)

        # ---------- 2D: gold inside a ring ----------
        self.play(FadeOut(VGroup(cap3, axis, g1, b1, para, lab, split, ok)), run_time=0.5)
        S, KZ, c0 = 1.3, 0.62, DOWN * 0.3
        th = ValueTracker(1.0)      # 1 = top view, 0 = side view
        lift = ValueTracker(0.0)

        def proj(u, v, z):
            a = th.get_value() * PI / 2
            return c0 + np.array([u * S, (z * lift.get_value() * KZ - 1.8 * lift.get_value()) * np.cos(a) + v * S * np.sin(a), 0])

        gpts = always_redraw(lambda: VGroup(*[gdot(proj(u, v, u * u + v * v)) for u, v in P_GOLD]))
        bpts = always_redraw(lambda: VGroup(*[bdot(proj(u, v, u * u + v * v)) for u, v in P_BLUE]))
        pts = VGroup(gpts, bpts)
        cap4 = say("Now in two dimensions", 54).move_to(cap)
        self.play(Write(cap4), FadeIn(pts), run_time=0.8)
        self.until(L[4] + 0.5 * D[4])
        rod = Line(LEFT * 4.2, RIGHT * 4.2).set_stroke(RED, 5).move_to(c0)
        self.play(FadeIn(rod), run_time=0.2)
        self.play(Rotate(rod, PI, about_point=c0), run_time=1.8)
        no2 = say("No straight line works", 46, RED).move_to(DOWN * 4.4)
        self.play(FadeOut(rod), FadeIn(no2, shift=UP * 0.2), run_time=0.5)
        self.until(L[5])

        # ---------- Lift by distance, tilt to the side ----------
        cap5 = say("Lift by distance from the centre", 50).move_to(cap)
        fit(cap5, 8.4)
        self.play(FadeTransform(cap4, cap5), FadeOut(no2), run_time=0.5)
        self.play(th.animate.set_value(0.06), lift.animate.set_value(1.0), run_time=2.4, rate_func=smooth)
        zc = ValueTracker(6.5)

        def sheet():
            R = 2.4
            corners = [proj(x, y, zc.get_value()) for x, y in ((-R, -R), (R, -R), (R, R), (-R, R))]
            return Polygon(*corners).set_fill(GOLD, 0.16).set_stroke(GOLD, 4)
        sh = always_redraw(sheet)
        self.play(FadeIn(sh), run_time=0.4)
        self.remove(bpts); self.add(bpts)   # blue points draw over the sheet, gold under it
        self.play(zc.animate.set_value(1.6), run_time=1.6, rate_func=smooth)
        self.until(L[6])

        # ---------- Back to the top: the cut is a circle ----------
        cap6 = say("From above, it's a circle", 54).move_to(cap)
        fit(cap6, 8.4)
        circle = Circle(radius=np.sqrt(1.6) * S).set_stroke(GOLD, 6).move_to(c0)
        sh.clear_updaters()
        self.play(FadeTransform(cap5, cap6), FadeOut(sh), th.animate.set_value(1.0), run_time=1.6, rate_func=smooth)
        self.play(Create(circle), run_time=0.9)
        curved = hand("curved boundary, straight cut", 48, GOLD).move_to(DOWN * 4.4)
        fit(curved, 8.2)
        self.play(Write(curved), run_time=0.8)
        self.until(L[7] - 0.4)

        # ---------- The trick: only dot products ----------
        gpts.clear_updaters(); bpts.clear_updaters()
        self.play(FadeOut(VGroup(pts, circle, curved, cap6)), run_time=0.5)
        cap7 = say("An SVM only needs", 54).move_to(UP * 5.0)
        o = DOWN * 2.0 + LEFT * 2.0
        va = Arrow(o, o + np.array([3.4, 1.0, 0]), buff=0, color=GOLD, stroke_width=7)
        vb = Arrow(o, o + np.array([1.6, 2.9, 0]), buff=0, color=BLUE, stroke_width=7)
        la = title("a", 64, GOLD).next_to(va.get_end(), RIGHT, buff=0.15)
        lb = title("b", 64, BLUE).next_to(vb.get_end(), UP, buff=0.15)
        dp = title("a · b", 120, INK).move_to(UP * 3.3)
        dl = pill("dot products", size=40).move_to(DOWN * 3.6)
        self.play(Write(cap7), GrowArrow(va), GrowArrow(vb), FadeIn(la), FadeIn(lb), run_time=0.9)
        self.play(FadeIn(dp, scale=0.8), FadeIn(dl, shift=UP * 0.2), run_time=0.7)
        self.until(L[8] - 0.4)

        # ---------- The kernel ----------
        self.play(FadeOut(VGroup(cap7, va, vb, la, lb, dl)), dp.animate.scale(0.5).move_to(UP * 5.2), run_time=0.6)
        k1 = title("k(a, b) = (a · b)²", 76, GOLD).move_to(UP * 2.6)
        fit(k1, 8.4)
        eq = title("=", 76, INK).next_to(k1, DOWN, buff=0.35)
        k2 = title("lift(a) · lift(b)", 76, INK).next_to(eq, DOWN, buff=0.35)
        fit(k2, 8.4)
        same = mono("same number, computed in 2D", 32, MUTED).next_to(k2, DOWN, buff=0.5)
        self.play(Write(k1), run_time=0.9)
        self.play(FadeIn(eq), FadeIn(k2, shift=UP * 0.2), FadeIn(same), run_time=0.8)
        box = rough_box(4.6, 1.3, INK, 4, radius=0.3).move_to(DOWN * 3.6)
        bl = body("build the lift", 40, INK).move_to(box)
        strike = Line(box.get_corner(DL) + UR * 0.15, box.get_corner(UR) + DL * 0.15).set_stroke(RED, 7)
        self.until(L[8] + 0.55 * D[8])
        self.play(Create(box), FadeIn(bl), run_time=0.5)
        self.play(Create(strike), run_time=0.4)
        self.until(L[9] - 0.4)

        # ---------- Infinite dimensions ----------
        self.play(FadeOut(VGroup(dp, k1, eq, k2, same, box, bl, strike)), run_time=0.5)
        rbf = mono("k(a, b) = exp(−|a − b|²)", 40, INK).move_to(UP * 4.2)
        inf1 = title("infinitely many", 92, GOLD)
        inf2 = title("dimensions", 92, HEADING)
        grp = VGroup(inf1, inf2).arrange(DOWN, buff=0.25).move_to(UP * 1.0)
        fit(inf1, 8.4)
        price = body("for the price of one small formula", 38, INK).move_to(DOWN * 2.0)
        fit(price, 8.4)
        self.play(FadeIn(rbf, shift=UP * 0.2), run_time=0.6)
        self.play(FadeIn(inf1, scale=0.85), FadeIn(inf2, scale=0.85), run_time=0.8)
        self.play(FadeIn(price, shift=UP * 0.2), run_time=0.6)
        self.until(L[10] - 0.4)

        # ---------- End card ----------
        self.play(FadeOut(VGroup(rbf, grp, price)), run_time=0.5)
        e0 = kicker("PRAISe Lab · Shorts", 30)
        e1 = title("AI for", 96, HEADING)
        e2 = title("Engineers", 110, GOLD)
        rule_ = Line(LEFT * 1.6, RIGHT * 1.6).set_stroke(GOLD, 3, 0.6)
        e3 = body("Big ideas in under a minute", 40, BODY)
        e4 = pill("Follow for more", size=38)
        end = VGroup(e0, e1, e2, rule_, e3, e4).arrange(DOWN, buff=0.4).move_to(DOWN * 0.2)
        rule_.shift(DOWN * 0.1); e3.shift(DOWN * 0.15); e4.shift(DOWN * 0.45)
        self.play(FadeIn(e0, shift=UP * 0.2), FadeIn(VGroup(e1, e2), shift=UP * 0.3), run_time=0.7)
        self.play(Create(rule_), FadeIn(e3, shift=UP * 0.2), run_time=0.5)
        self.play(FadeIn(e4, shift=UP * 0.2), run_time=0.5)
        self.until(END)
