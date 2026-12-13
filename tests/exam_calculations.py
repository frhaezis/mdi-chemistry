"""Recalculate numerical keys independently for selected exam training problems."""
from pathlib import Path
import json
from math import isclose

def check(subject, cases):
    data = json.loads((Path(__file__).resolve().parents[1] / 'site/data' / (subject+'-ege-guide.json')).read_text())
    for number, expected in cases.items():
        steps = data['drills'][number-1][6]
        for index, value in enumerate(expected):
            if value is not None:
                assert isclose(float(steps[index][1]), value), (subject, number, index, value)

check('biology', {
    3: [16*2], 4: [100/2], 25: [24*1.5, (24*1.5)/(12*0.5)],
    26: [100*(0.58-0.20), 2000/20], 27: [4*3, 4-1, 3-1], 28: [None, None, 100*(90+90)/(410+90+90+410)]
})
extent = min(100*0.111/111, 150*0.106/106)
filtrate = 250-extent*100
salt = 2*extent*58.5
check('chemistry', {
    23: [8-2*(5-3), 5-3], 26: [100*150*0.12/(150+75)], 27: [286*9/18],
    28: [50/100*56*0.8], 33: [8.8/44, 4.6-12*8.8/44-2*5.4/18],
    34: [extent, filtrate, salt, 100*salt/filtrate]
})
ratio = (144/450)/(120/300)
work = 200*(5-2)
emf = 0.4*0.5*6
speed = 2*6/(2+4)
deceleration = 0.2*10
check('physics', {
    1: [(2+6)/2*2+6*2], 2: [(18-0.2*4*10)/4], 3: [(2*5-3)/(2+3)],
    4: [30*15/25], 7: [450/300], 8: [0.2*4200*(50-20)/1000],
    11: [12/4+12/6], 12: [0.5*3*0.2], 13: [1/(1/10-1/15)], 16: [44-20],
    19: [2+3/5, 1/5/2], 21: [1/(1/10+1/10)], 22: [300*10*12, 300*10*12/20/1000],
    23: [ratio, 100*(1-ratio)], 24: [work, 1.5*work, 2.5*work],
    25: [emf, emf/3, 0.4*emf/3*0.5], 26: [None, speed, deceleration, speed**2/(2*deceleration)]
})
