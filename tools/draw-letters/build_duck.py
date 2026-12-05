"""d is for duck (dx_duck_d), Animals a to z, slot d: version 2 (5 Dec 2026). It takes the place of the first duck (same key).
His words: he did not like "that duck drawing" for the small d, asked for four designs, picked number 1 ("Duck") on Claude's
sheet d-duck-dinosaur-dog-donkey.png ("Yes, duck is perfect") and said to make the steps and put it live without a look first.

A mallard standing tall to quack, seen from the side, facing right. The d is where it was on the first duck:
  the round   its body
  the stick   the front of its neck, carrying straight on down its chest to its tummy
What is new: a real duck's shape (the first one was a ball with a tube for a neck and a ball for a head, on water).
A round chest sits in front of the stick, so the stick is no longer the hard front edge of the whole bird, and nothing
hangs loose at its foot: the chest's line comes back to the foot of the stick and carries on under to the body.
  The round meets the stick at two points and is cut off flat by it (a full circle that only touches the stick fails
  "no line runs along another"): the same d as the dim sum's.
  The back of the neck meets the body at a clear angle (about 26 degrees), not sliding into it, for the same check.
  The far foot stands 2.2 higher than the near one, so its lines stop on the near leg and the near heel, well away from
  their corner.
No extras (his ask of 25 Nov): the sketch's quack lines and grass are left out, and the picture sits in the middle of the paper.
The body, the ring round its neck and the tail stay white paper; no white is shut inside a colour, so there is no white file.
Written in the sketch's numbers. Points that belong to the body are moved 0.8 to the right (B), because the round's
middle moved that far when it was cut flat by the stick.

    python3 build_duck.py
"""
from bcommon import *

p = Pic(s=1.0, dx=4.6, dy=2.0)
X, FOOT, R, OFF = 57.0, 78.0, 17.0, 16.2                        # the d: its stick, the foot of the stick, the round, how far the round's middle is from the stick
CX, CY = X - OFF, FOOT - R
HH = math.sqrt(R * R - OFF * OFF); ANG = math.degrees(math.atan2(HH, OFF))
HC, HRX, HRY, TILT = (55.4, 15.6), 11.0, 9.8, -12.0             # the head: an oval, tipped back a little (it is looking up to quack)
LEG_FAR, LEG_NEAR, UP = 35.0, 43.0, 2.2


def turn(pt):
    a = math.radians(TILT); x, y = pt[0] - HC[0], pt[1] - HC[1]
    return (HC[0] + x * math.cos(a) - y * math.sin(a), HC[1] + x * math.sin(a) + y * math.cos(a))


def Hd(dx, dy):
    """a point on the head, measured from its middle before it is tipped"""
    return turn((HC[0] + dx, HC[1] + dy))


def B(x, y):
    return (x + 0.8, y)


def on_round(deg, r=R):
    return (CX + r * math.cos(math.radians(deg)), CY + r * math.sin(math.radians(deg)))


HEAD = [Seg(*[turn(q) for q in s.p]) for s in circle(HC[0], HC[1], HRX, -90, HRY)]
TOP = round(max(pt[1] for s in HEAD for _, pt in line_hits_seg((X, 0), (X, 100), s)), 2)     # the stick stops on the bottom of the head

D_ROUND = arc(CX, CY, R, R, -ANG, -360 + ANG, start=P(X, CY - HH), end=P(X, CY + HH))
D_STICK = Seg((X, TOP), (X, FOOT))

# the back of the neck, the ring round it, the chest and the tummy line
BACK = smooth([Hd(HRX * math.cos(math.radians(160)), HRY * math.sin(math.radians(160))), (44.7, 29.6), (43.4, 35.6), (40.9, 39.6), on_round(252)])
Y1, Y2 = round(TOP + 3.4, 2), round(TOP + 7.4, 2)
back_at = lambda y: cut_chain_y(BACK, y)[0][-1].b
CHEST = smooth([(X, 47.0), (X + 5.4, 51.2), (X + 8.8, 60.0), (X + 7.4, 69.6), (X + 2.8, 76.2), (X, FOOT)])
TUMMY = smooth([(X, FOOT), (53.3, 79.0), (50.2, 78.2), on_round(64)])

# the tail and the legs go behind the body; their hidden ends are taken away by the body's region
TIP = B(11.5, 46.2)
TAIL = smooth([on_round(238, R - 2), B(24.5, 47.4), B(17.8, 49.4), TIP]) + smooth([TIP, B(14.6, 54.6), B(19.6, 62.0), on_round(158, R - 2)])
TAIL += [Seg(TAIL[-1].b, TAIL[0].a)]


def leg(x0, up=0.0):
    """a thin leg and a flat foot pointing forward, as one outline (its top is hidden by the body)"""
    yb = 90.5 - up
    return poly((x0, 72), (x0, yb - 4.3), (x0 - 1.9, yb - 1.7), (x0 - 1.2, yb), (x0 + 10.0, yb), (x0 + 8.0, yb - 1.5), (x0 + 9.8, yb - 2.5),
                (x0 + 2.5, yb - 4.3), (x0 + 2.5, 72), closed=True)


p.shape('tail', TAIL, step=8)
p.stroke('tailfeather', Seg(B(17.6, 52.6), B(20.4, 52.2), B(23.0, 53.2), B(24.6, 55.0)), step=8, deco=True)
p.shape('legfar', leg(LEG_FAR, UP), step=10)
p.shape('legnear', leg(LEG_NEAR), step=10)
p.region('bodyR', D_ROUND, Seg((X, CY + HH), (X, CY - HH)))
p.shape('wing', smooth([B(50.6, 58.6), B(46.0, 53.4), B(38.0, 52.8), B(30.6, 57.2), B(27.4, 63.6), B(34.0, 66.6), B(43.0, 67.2), B(49.6, 64.0)], closed=True), step=9)
p.stroke('feather1', Seg(B(31.6, 60.2), B(33.4, 61.6), B(33.6, 63.4), B(32.6, 65.0)), step=9, deco=True)
p.stroke('feather2', Seg(B(36.4, 60.6), B(38.2, 62.0), B(38.4, 63.8), B(37.4, 65.6)), step=9, deco=True)
# the open beak sits behind the head, so the head hides where each part begins
p.shape('beaklow', smooth([Hd(9, 0.8), Hd(15, 1.4), Hd(19.8, 4.0), Hd(19.4, 6.2), Hd(14.5, 6.2), Hd(8.2, 5.2)], closed=True, k=0.8), step=5)
p.shape('beaktop', smooth([Hd(8.5, -4.8), Hd(15.5, -6.2), Hd(22.4, -5.2), Hd(23.4, -2.6), Hd(16.5, -0.6), Hd(9, 0.4)], closed=True, k=0.8), step=5)
p.shape('head', HEAD, step=2)
p.stroke('back', BACK, step=3)
p.stroke('ring1', Seg(back_at(Y1), (X, Y1)), step=7)
p.stroke('ring2', Seg(back_at(Y2), (X, Y2)), step=7)
p.stroke('chest', CHEST, step=4)
p.stroke('tummy', TUMMY, step=4)
# ---- the d, in front of everything ----
p.stroke('d_round', D_ROUND, step=1)
p.stroke('d_stick', D_STICK, step=1)
p.build()

eye = dot(*p.pt(*Hd(3.4, -3.0)), w=4.0)

steps = [
    step('Start with a d', 'Draw a small letter d: a big round shape, then a tall straight line down its right side.', p.step(1)),
    step('The head', 'Draw a big oval head on top of the tall line. The top of the line just touches it.', p.step(2)),
    step('The neck', 'Draw a line from the back of the head down to the round body. Now the tall line is the front of its neck.', p.step(3)),
    step('The chest', 'Start half-way down the tall line. Draw a big curve out and back to the bottom of the line, then a little way on under the body.', p.step(4)),
    step('The beak', 'Draw an open beak on the front of the head: a long top part and a shorter bottom part. Quack!', p.step(5)),
    step('The eye', 'Draw a dot on the head for the eye.', [eye]),
    step('A ring round its neck', 'Draw two short lines across the neck, just under the head.', p.step(7)),
    step('The tail', 'Draw a pointed tail on the back of the body, curling up at the tip. Add a little curved line on it.', p.step(8)),
    step('The wing', 'Draw a wing in the middle of the round body, pointed at the back. Add two little curved lines for feathers.', p.step(9)),
    step('Legs and feet', 'Draw two thin legs under the body. Give each one a flat foot that points forward.', p.step(10)),
    step('Colour green', 'Colour the head green, and the neck down to the first line. Leave the ring white.',
         [p.ring('green', 'head'), p.face('green', (51.2, Y1 - 1.2))], use='green'),
    step('Colour yellow', 'Colour both parts of the beak yellow.', [p.face('yellow', Hd(16, -3.4)), p.face('yellow', Hd(14.5, 3.7))], use='yellow'),
    step('Colour brown', 'Colour the neck under the ring brown, and the chest on both sides of the tall line.',
         [p.face('brown', (50.5, Y2 + 5)), p.face('brown', (X + 4.5, 62)), p.face('brown', (X - 2.2, 73.5))], use='brown'),
    step('Colour grey', 'Colour the wing grey.', [p.ring('grey', 'wing')], use='grey'),
    step('Colour orange', 'Colour the legs and the feet orange.', [p.face('orange', (LEG_FAR + 1.25, 81)), p.face('orange', (LEG_NEAR + 1.25, 82))], use='orange'),
]
D = drawing('dx_duck_d', 'd is for duck', 3, 15, 'animals', ['Letters', 'Animals'],
            'A duck standing tall to quack. The small letter d is hiding in it: the round body is its round shape, and the front of the neck and chest is its stick.',
            steps, ['green', 'yellow', 'brown', 'grey', 'orange'])
ok = finish('duck', D, {'set': 'animals-az', 'slot': 'd', 'kind': 'hop', 'age_from': 5}, p)
