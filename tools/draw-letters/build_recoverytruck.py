"""R is for Recovery truck (dx_recoverytruck_r), Vehicles A to Z, slot R (29 Nov 2026). It takes the place of R is for Rocket.
From his pick: number 1, "Like your picture", on the sheet R-recovery-truck.png (four recovery trucks sketched that morning).

A recovery truck facing right, with its crane hanging over the back. The R is the crane:
  the straight line  the flat back of the round lamp on top, then the rope down to the hook
  the bump           the round lamp
  the leg            the underside of the arm
The truck faces right so the hook hangs on the left, or the R would be back to front. Written in the sketch's numbers.

    python3 build_recoverytruck.py
"""
from bcommon import *

p = Pic(s=0.95, dx=1.6, dy=-2.4)
XS, TOP, WAIST, BASE, SS, FDX = 12, 24, 42.5, 60, 7.5, 21.5      # the R
RR = (WAIST - TOP) / 2; CY = (TOP + WAIST) / 2; CX = XS + SS
a45 = math.radians(45)
TA = (CX + RR * math.cos(a45), CY + RR * math.sin(a45))          # where the top of the arm leaves the lamp
TB = (XS + FDX + 8, BASE)                                        # and where it lands on the back of the truck

# ---- the wheels' places are needed first: tyres sit in front of the back and the cab ----
BACK = "M60,60 L21.6,60 Q20,60 20,61.6 L20,73.4 Q20,75 21.6,75 L60,75"          # open at the cab end: the cab's back wall closes it
p.region('backR', one(BACK + " Z"))
p.stroke('back', one(BACK), step=4)
p.stroke('armtop', Seg(TA, TB), step=5)
p.stroke('beacon', one("M68.6,32 L68.6,29.5"), arc(72, 29.5, 3.4, 3.4, 180, 360), one("M75.4,29.5 L75.4,32"), step=8)
p.shape('cab', one("M60,75 L60,36 Q60,32 64,32 L80,32 Q83,32 84.4,34.6 L91.2,48.4 L93.6,49.4 Q96.5,50.8 96.5,54 L96.5,75 Z"), step=6)
p.shape('window', one("M66.2,37.4 L78.8,37.4 Q80.4,37.4 81.2,38.9 L86.6,49.6 Q87.1,50.8 85.8,50.8 L66.2,50.8 Q64.8,50.8 64.8,49.4 L64.8,38.8 Q64.8,37.4 66.2,37.4 Z"), step=7)
p.stroke('handle', Seg((67, 56.6), (71.4, 56.6)), step=7, deco=True)
p.shape('headlight', rrect(90, 56.4, 94, 62, 1), step=8)
p.shape('bumper', rrect(89.6, 71, 99, 76.4, 1.6), step=6)
for i, x in enumerate((33.5, 80)):
    p.shape('tyre%d' % i, circle(x, 79.8, 8.8), step=3)
    p.shape('hub%d' % i, circle(x, 79.8, 3.9), step=3)
# the hook: a fat J hanging from the end of the rope
hook = (one("M13.3,61.3 L13.3,66.5") + arc(8.5, 66.5, 4.8, 4.8, 0, 180) + one("M3.7,66.5 L3.7,65") + arc(5, 65, 1.3, 1.3, 180, 360)
        + one("M6.3,65 L6.3,66.5") + arc(8.5, 66.5, 2.2, 2.2, 180, 0) + one("M10.7,66.5 L10.7,61.3") + arc(12, 61.3, 1.3, 1.3, 180, 360))
p.shape('hook', hook, step=2)

# ---- the R, in front of everything ----
p.stroke('r_stick', Seg((XS, TOP), (XS, BASE)), step=1)
p.stroke('r_bump', Seg((XS, TOP), (CX, TOP)), arc(CX, CY, RR, RR, -90, 90), Seg((CX, WAIST), (XS, WAIST)), step=1)
p.stroke('r_leg', Seg((XS, WAIST), (XS + FDX, BASE)), step=1)
p.build()

steps = [
    step('Start with an R', 'Draw a big capital R: a straight line down, a round bump at the top, and a slanting leg.', p.step(1)),
    step('The hook', 'Draw a fat hook hanging from the bottom of the straight line. It curls round to the left, like a letter J.', p.step(2)),
    step('Two wheels', 'Draw a big circle under the leg of the R, and another one further along. Draw a small circle inside each one.', p.step(3)),
    step('The back of the truck', 'From the foot of the leg draw a long box. It goes along above the first wheel and down to its middle.', p.step(4)),
    step('The arm', 'Draw a line from the bottom of the round bump down to the truck. Now the leg of the R is a strong arm.', p.step(5)),
    step('The cab', 'Draw the cab on the end of the box, taller than the box, with a sloping front. Add a little bumper at the bottom.', p.step(6)),
    step('The window', 'Draw a big window in the cab, sloping at the front like the cab. Add a short line for the door handle.', p.step(7)),
    step('The lights', 'Draw a round light on the roof. Draw a small square light at the front of the cab.', p.step(8)),
    step('Colour yellow', 'Colour the round lamp on the crane yellow. Colour the cab yellow, round the window. Colour the small light yellow too.',
         [p.face('yellow', (17, 33)), p.face('yellow', (70, 65), holes=('window', 'headlight')), p.ring('yellow', 'headlight')], use='yellow'),
    step('Colour red', 'Colour the arm of the crane red. Colour the back of the truck red.', [p.face('red', (30, 52)), p.face('red', (45, 66))], use='red'),
    step('Colour light blue', 'Colour the window light blue.', [p.ring('lblue', 'window')], use='lblue'),
    step('Colour orange', 'Colour the light on the roof orange.', [p.face('orange', (72, 29.5))], use='orange'),
    step('Colour grey', 'Colour the hook grey. Colour the bumper and the middle of each wheel grey.',
         [p.ring('grey', 'hook'), p.ring('grey', 'bumper'), p.ring('grey', 'hub0'), p.ring('grey', 'hub1')], use='grey'),
    step('Colour black', 'Colour the two tyres black, round the small circles.',
         [p.ring('black', 'tyre0', holes=('hub0',)), p.ring('black', 'tyre1', holes=('hub1',))], use='black'),
]
D = drawing('dx_recoverytruck_r', 'R is for Recovery truck', 3, 15, 'vehicles', ['Letters', 'Vehicles'],
            'A recovery truck with a crane and a hook. The capital R is hiding in the crane: its round lamp, the rope down to the hook, and the arm.',
            steps, ['yellow', 'red', 'lblue', 'orange', 'grey', 'black'])
ok = finish('recoverytruck', D, {'set': 'vehicles-AZ', 'slot': 'R', 'kind': 'drive', 'age_from': 5}, p)
