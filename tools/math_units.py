"""40 math units in 1st-grade textbook order. Answers are always computed, never typed."""
import random, json

def bat(n):  # does the number's reading end in a final consonant?
    return str(n)[-1] in '013678'
def J(n, pair):  # J(5,'은는') -> '5는'
    m = {'은는': ('은', '는'), '이가': ('이', '가'), '을를': ('을', '를'), '과와': ('과', '와'), '이에요': ('이에요', '예요')}
    return f"{n}{m[pair][0 if bat(n) else 1]}"
KOR = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열']
ORD = ['', '첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째', '여덟째', '아홉째']
ICONS = ['🍎', '🍓', '⭐', '🐥', '🍪', '🎈', '🐟', '🌷', '🍬', '🐞']
SOLID = {'box': '상자 모양', 'cyl': '둥근기둥 모양', 'ball': '공 모양'}
FLAT = {'sq': '네모', 'tri': '세모', 'cir': '동그라미'}

class U:
    def __init__(s, seed): s.r = random.Random(seed); s.out = []; s.seen = set()
    def add(s, prompt, ans, wrongs, card, visual, explain):
        ans = str(ans); wrongs = [str(w) for w in wrongs]
        key = (prompt, json.dumps(visual, sort_keys=True))
        if key in s.seen or len(s.out) >= 10: return False
        assert ans not in wrongs and len(set(wrongs)) == len(wrongs) and wrongs, (prompt, ans, wrongs)
        s.seen.add(key); ch = [ans] + wrongs; s.r.shuffle(ch)
        s.out.append(dict(type='choice', subject='수학', prompt=prompt, choices=ch, answer=ans, explain=explain, visualCard=card, visual=visual))
        return True
    def num(s, prompt, ans, card, visual, explain, lo=0, hi=100, step=1, unit=''):
        c = [ans + d * step for d in (-1, 1, -2, 2, 3, -3) if lo <= ans + d * step <= hi]
        w = s.r.sample(c[:4], 3) if len(c) >= 4 else c[:3]
        return s.add(prompt, f'{ans}{unit}', [f'{x}{unit}' for x in w], card, visual, explain)
    def icon(s): return s.r.choice(ICONS)
    def shuf(s, it): l = list(it); s.r.shuffle(l); return l

def slide(say, card, **v): return dict(text=say, visualCard=card, visual=v)

def count(u, a, b):
    for n in u.shuf(range(a, b + 1)) * 6:
        k = len(u.out)
        if k < 5: ic = ICONS[(n * 3 + k) % 10]; u.num('모두 몇 개일까요?', n, 'count', dict(n=n, icon=ic), f'하나씩 짚으며 세면 {J(n,"이에요")}.', 1, b + 2)
        elif k < 8:
            ic = ICONS[(n + k) % 10]
            u.add('수를 바르게 센 말은 무엇일까요?', KOR[n], [KOR[x] for x in range(max(1, n - 1), n + 3) if x != n and x <= 10][:3], 'count', dict(n=n, icon=ic), f'{J(n,"은는")} {KOR[n]}라고도 세어요.' if not n in (1, 2, 3) else f'{J(n,"은는")} "{KOR[n]}"이라고 세어요.')
        else: u.num(f'"{KOR[n]}"을 수로 쓰면 무엇일까요?', n, 'eq', dict(text=KOR[n]), f'"{KOR[n]}"을 수로 쓰면 {J(n,"이에요")}.', 1, b + 2)

def add_pics(u, pairs, n, big=False):
    k = 0
    T = ['{}개와 {}개를 더하면 모두 몇 개일까요?', '{} + {}의 값은 얼마일까요?', '{}마리가 있는데 {}마리가 더 왔어요. 모두 몇 마리일까요?', '접시에 {}개, 바구니에 {}개 있어요. 모두 몇 개일까요?']
    for a, b in pairs:
        if k >= n: break
        t = T[k % 4]; ic = '🐥' if '마리' in t else u.r.choice([i for i in ICONS if i not in '🐥🐟🐞'])
        vis = ('tenadd', dict(a=a, b=b)) if big else ('math_add', dict(a=a, b=b, icon=ic))
        if big and a + b > 10:
            need = 10 - a; ex = f'{a}에 {J(need,"을를")} 더해 10을 만들고, 남은 {J(b-need,"을를")} 더하면 {J(a+b,"이에요")}.'
        else: ex = f'{a} + {b} = {J(a+b,"이에요")}.'
        k += u.num(t.format(a, b), a + b, vis[0], vis[1], ex, 0, 20)

def sub_pics(u, pairs, n, big=False):
    k = 0
    T = ['{}개에서 {}개를 빼면 몇 개가 남을까요?', '{} - {}의 값은 얼마일까요?', '{}마리 중에서 {}마리가 집에 갔어요. 몇 마리가 남았을까요?', '사탕 {}개 중에서 {}개를 먹었어요. 몇 개가 남았을까요?']
    for a, b in pairs:
        if k >= n: break
        t = T[k % 4]; ic = '🐥' if '마리' in t else '🍬' if '사탕' in t else u.r.choice([i for i in ICONS if i not in '🐥🐟🐞'])
        vis = ('tensub', dict(a=a, b=b)) if big else ('math_sub', dict(a=a, b=b, icon=ic))
        if big and a > 10 and b > a - 10:
            o = a - 10; ex = f'{a}에서 {J(o,"을를")} 먼저 빼면 10, {J(b-o,"을를")} 더 빼면 {J(a-b,"이에요")}.'
        else: ex = f'{a} - {b} = {J(a-b,"이에요")}.'
        k += u.num(t.format(a, b), a - b, vis[0], vis[1], ex, 0, 20)

def next_nums(u, lo, hi, n):
    k = 0
    for x in [x for _ in range(4) for x in u.shuf(range(lo, hi))]:
        if k >= n: break
        m = k % 3
        if m == 0: k += u.num(f'{x}보다 1 큰 수는 무엇일까요?', x + 1, 'row', dict(cells=[x, '?']), f'{x} 바로 다음 수는 {J(x+1,"이에요")}.', 0, 100)
        elif m == 1 and x - 1 >= lo - 1 and x > 0: k += u.num(f'{x}보다 1 작은 수는 무엇일까요?', x - 1, 'row', dict(cells=['?', x]), f'{x} 바로 앞의 수는 {J(x-1,"이에요")}.', 0, 100)
        elif m == 2 and x + 2 <= 100: k += u.num(f'{J(x,"과와")} {x+2} 사이에 있는 수는 무엇일까요?', x + 1, 'row', dict(cells=[x, '?', x + 2]), f'{x}, {x+1}, {x+2} 순서예요.', 0, 100)

def bigger(u, lo, hi, n, card='nums'):
    k = 0; P = u.shuf([(a, b) for a in range(lo, hi + 1) for b in range(lo, hi + 1) if a != b and abs(a - b) <= max(4, (hi - lo) // 3)])
    for a, b in P:
        if k >= n: break
        big = k % 2 == 0; ans = max(a, b) if big else min(a, b); w = a + b - ans
        if card == 'groups': v = dict(a=['🍎', a], b=['🍊', b])
        else: v = dict(items=[a, b])
        k += u.add(f'{J(a,"과와")} {b} 중에서 더 {"큰" if big else "작은"} 수는 무엇일까요?', ans, [w], card, v, f'{J(max(a,b),"은는")} {min(a,b)}보다 큰 수예요.')

def seq(u, starts, step, n, L=5):
    k = 0
    for s in u.shuf(starts):
        if k >= n: break
        cells = [s + step * i for i in range(L)]
        if min(cells) < 0 or max(cells) > 100: continue
        h = u.r.randrange(1, L); a = cells[h]; show = cells[:]; show[h] = '?'
        k += u.num('?에 들어갈 수는 무엇일까요?', a, 'row', dict(cells=show), f'{abs(step)}씩 {"커져요" if step>0 else "작아져요"}. 그래서 {J(a,"이에요")}.', 0, 100, 1 if abs(step) == 1 else abs(step) if abs(step) == 10 else 1)

def split(u, wholes, n, mode='both'):
    k = 0
    for w, l in u.shuf([(w, l) for w in wholes for l in range(1, w)]):
        if k >= n: break
        if mode == 'join' or (mode == 'both' and k % 2):
            k += u.num(f'{J(l,"과와")} {J(w-l,"을를")} 모으면 얼마일까요?', w, 'math_split', dict(whole='?', left=l, right=w - l), f'{J(l,"과와")} {J(w-l,"을를")} 모으면 {J(w,"이에요")}.', 1, 12)
        else:
            k += u.num(f'{J(w,"은는")} {J(l,"과와")} 몇으로 가를 수 있을까요?', w - l, 'math_split', dict(whole=w, left=l, right='?'), f'{J(w,"은는")} {J(l,"과와")} {w-l}{"으로" if (w-l) in (3,6) else "로"} 가를 수 있어요.', 0, 10)

def compare(u, sets):
    for prompt, card, vis, ans, wr, ex in sets: u.add(prompt, ans, wr, card, vis, ex)

def tens_q(u, vals, n):
    k = 0
    for x in u.shuf(vals):
        if k >= n: break
        t, o = divmod(x, 10); m = k % 3
        if m == 0: k += u.num('모형이 나타내는 수는 무엇일까요?', x, 'tens', dict(t=t, o=o), f'10개씩 {t}묶음과 낱개 {o}개는 {J(x,"이에요")}.', 0, 100)
        elif m == 1: k += u.add(f'10개씩 {t}묶음과 낱개 {o}개는 얼마일까요?', x, [w for w in dict.fromkeys([o * 10 + t, x + 1, x + 10 if x < 90 else x - 10, t + o]) if w != x][:3], 'tens', dict(t=t, o=o), f'{t*10}에 {J(o,"을를")} 더하면 {J(x,"이에요")}.')
        else: k += u.num(f'{J(x,"은는")} 10개씩 몇 묶음과 낱개 {o}개일까요?', t, 'tens', dict(t=t, o=o), f'{J(x,"은는")} 10개씩 {t}묶음과 낱개 {o}개예요.', 0, 10, unit='묶음')

SINO = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구']
NAT = {20: '스물', 30: '서른', 40: '마흔', 50: '쉰', 60: '예순', 70: '일흔', 80: '여든', 90: '아흔'}
def sino(x): t, o = divmod(x, 10); return ('' if t == 0 else ('십' if t == 1 else SINO[t] + '십')) + SINO[o]

def shapes(u, kind):
    N = SOLID if kind == 'solid' else FLAT
    objs = {'box': ['선물 상자 🎁', '주사위 🎲', '냉장고', '벽돌 🧱'], 'cyl': ['통조림 🥫', '북 🥁', '두루마리 휴지 🧻', '건전지 🔋'], 'ball': ['축구공 ⚽', '구슬 🔮', '수박 🍉', '지구본 🌍']} if kind == 'solid' else \
           {'sq': ['공책 📒', '창문 🪟', '편지 봉투 ✉️', '액자 🖼️'], 'tri': ['삼각자 📐', '조각 피자 🍕', '삼각김밥 🍙', '옷걸이'], 'cir': ['동전 🪙', '시계 🕐', '접시 🍽️', '도넛 🍩']}
    ks = list(N)
    for k in u.shuf(ks): u.add('이 모양의 이름은 무엇일까요?', N[k], [N[x] for x in ks if x != k], kind, dict(items=[k]), f'이 모양은 {N[k]}이에요.' if kind == 'solid' else f'이 모양은 {N[k]}예요.')
    for i, k in enumerate(u.shuf(ks)):
        o = objs[k][i]; u.add(f'{o} — 어떤 모양일까요?', N[k], [N[x] for x in ks if x != k], kind, dict(items=ks), f'{o}의 모양은 {N[k]}이에요.' if kind == 'solid' else f'{o}의 모양은 {N[k]}예요.')
    facts = [('어느 쪽으로도 잘 굴러가는 모양은?', 'ball', '공 모양은 모든 쪽이 둥글어요.'), ('눕히면 구르고 세우면 쌓을 수 있는 모양은?', 'cyl', '둥근기둥은 옆이 둥글고 위아래가 평평해요.'), ('구르지 않고 잘 쌓을 수 있는 모양은?', 'box', '상자 모양은 모든 면이 평평해요.')] if kind == 'solid' else \
            [('뾰족한 곳이 3군데인 모양은?', 'tri', '세모는 뾰족한 곳이 3군데예요.'), ('뾰족한 곳이 4군데인 모양은?', 'sq', '네모는 뾰족한 곳이 4군데예요.'), ('뾰족한 곳이 없고 둥근 모양은?', 'cir', '동그라미는 뾰족한 곳이 없어요.')]
    for p, k, e in facts: u.add(p, N[k], [N[x] for x in ks if x != k], kind, dict(items=ks), e)
    it = u.shuf([ks[0]] * 3 + [ks[1]] * 2 + [ks[2]] * 2); u.num(f'{N[ks[0]]}은 몇 개일까요?' if kind == 'solid' else f'{N[ks[0]]}는 몇 개일까요?', 3, kind, dict(items=it), '같은 모양을 찾아 하나씩 세어 보면 3개예요.', 1, 6)

def clocks(u, halves, n):
    k = 0
    for h, m in u.shuf([(h, m) for h in range(1, 13) for m in halves]):
        if k >= n: break
        f = lambda H, M: f'{(H-1)%12+1}시' + (' 30분' if M else '')
        w = list(dict.fromkeys([f(h + 1, m), f(h - 1, m), f(h, 30 - m) if len(halves) > 1 or m else f(h + 2, m), f(6 if h != 6 else 9, m)])); w = [x for x in w if x != f(h, m)][:3]
        ex = f'짧은바늘이 {J(h,"을를")}, 긴바늘이 12를 가리켜요.' if not m else f'짧은바늘이 {J(h,"과와")} {h%12+1} 사이, 긴바늘이 6을 가리켜요.'
        k += u.add(['몇 시일까요?', '시계가 가리키는 시각은 무엇일까요?'][k % 2] if not m else '시계가 가리키는 시각은 무엇일까요?', f(h, m), w, 'clock', dict(hour=h, minute=m), ex)

def patterns(u, n):
    sets = [['🍎', '🍌'], ['⭐', '🌙'], ['🐶', '🐱'], ['🔴', '🔵'], ['🌷', '🌻'], ['🍓', '🍇'], ['🚗', '🚌'], ['🟡', '🟢'], ['🐥', '🐸'], ['🎈', '🎁'], ['☀️', '☁️'], ['🍩', '🍪']]
    shapes_ = ['AB', 'AAB', 'ABB', 'ABC', 'AABB']
    for i, s in enumerate(u.shuf(sets)[:n]):
        sh = shapes_[i % 5]; third = next(x for x in ['🟣', '🍀'] if x not in s)
        mp = dict(A=s[0], B=s[1], C=third); L = len(sh) * 2 + 1 + i % 2; full = [mp[sh[j % len(sh)]] for j in range(L + 1)]
        ans = full[-1]; unit = ' '.join(mp[c] for c in sh)
        u.add('?에 올 그림은 무엇일까요?', ans, [x for x in (s + [third]) if x != ans], 'pattern', dict(items=full[:-1] + ['?']), f'{unit} 가 되풀이돼요.')

def two_digit(u, op, n):
    k = 0
    while k < n:
        a = u.r.randrange(11, 80); b = u.r.randrange(1, 40) if k % 2 else u.r.choice([1, 2, 3, 4, 5, 10, 20, 30])
        at, ao = divmod(a, 10); bt, bo = divmod(b, 10)
        if op == '+' and (ao + bo > 9 or at + bt > 9): continue
        if op == '-' and (bo > ao or bt > at or a == b): continue
        r = a + b if op == '+' else a - b
        w = [x for x in dict.fromkeys([r + 1, r - 1, r + 10 if r <= 89 else r - 20, r - 10 if r >= 10 else r + 2]) if 0 <= x <= 99 and x != r][:3]
        k += u.add(f'{a} {op} {b}의 값은 얼마일까요?', r, w, 'tens', dict(t=at, o=ao, op=op, t2=bt, o2=bo), f'10개씩 묶음은 묶음끼리, 낱개는 낱개끼리 계산하면 {J(r,"이에요")}.')

def won(n): return f'{n:,}원'
def money(u, prompt, ans, items, ex, step=100, lo=0, hi=20000):
    c = [ans + d * step for d in (-1, 1, 2, -2, 3) if lo < ans + d * step <= hi]
    return u.add(prompt, won(ans), [won(x) for x in c[:3]], 'money', dict(items=items), ex)

def coins(u):
    C = [10, 50, 100, 500]
    for c in u.shuf(C): u.add('이 동전은 얼마일까요?', won(c), [won(x) for x in C if x != c], 'money', dict(items=[[c, 1]]), f'동전에 {c}이라고 쓰여 있어요. {won(c)}이에요.')
    for a, b in ([10, 100], [500, 50], [50, 100], [500, 100]): u.add('어느 동전이 더 큰 돈일까요?', won(max(a, b)), [won(min(a, b))], 'money', dict(items=[[a, 1], [b, 1]]), f'{won(max(a,b))}이 {won(min(a,b))}보다 더 큰 돈이에요.')
    u.add('가장 작은 돈은 무엇일까요?', '10원', ['50원', '100원', '500원'], 'money', dict(items=[[500, 1], [10, 1], [100, 1], [50, 1]]), '10원, 50원, 100원, 500원 순서로 커져요.')
    u.add('가장 큰 돈은 무엇일까요?', '500원', ['50원', '100원', '10원'], 'money', dict(items=[[50, 1], [500, 1], [10, 1], [100, 1]]), '동전 중에서는 500원이 가장 커요.')
def same_coin(u, c, unit_name):
    for n in u.shuf(range(2, 10))[:6]: money(u, f'{won(c)}짜리 동전이 {n}개 있어요. 모두 얼마일까요?', c * n, [[c, n]], f'{unit_name}을 {n}번 세면 {won(c*n)}이에요.', c)
    money(u, f'{won(c)}짜리 동전이 10개 모이면 얼마일까요?', c * 10, [[c, 10]], f'{won(c)} 10개는 {won(c*10)}과 같아요.', c)
    u.add(f'{won(c*10)}이 되려면 {won(c)}짜리 동전이 몇 개 필요할까요?', '10개', ['5개', '9개', '100개'], 'money', dict(items=[[c * 10, 1]]), f'{won(c)} 10개가 모이면 {won(c*10)}이에요.')
    for n in u.shuf([6, 7, 8, 9])[:2]: u.add(f'{won(c)}짜리가 {n}개 있어요. {won(c*10)}이 되려면 몇 개가 더 필요할까요?', f'{10-n}개', [f'{x}개' for x in (11 - n, 12 - n, 13 - n)], 'money', dict(items=[[c, n]]), f'{n}개에 {10-n}개를 더하면 10개예요.')
def five(u):
    for n in u.shuf(range(1, 5)): money(u, f'500원 1개와 100원 {n}개는 모두 얼마일까요?', 500 + 100 * n, [[500, 1], [100, n]], f'500에서 100씩 {n}번 더 세면 {won(500+100*n)}이에요.')
    money(u, '500원 1개와 100원 5개는 모두 얼마일까요?', 1000, [[500, 1], [100, 5]], '100원 5개가 500원이니까 모두 1,000원이에요.')
    money(u, '500원짜리 2개는 모두 얼마일까요?', 1000, [[500, 2]], '500원 2개는 1,000원이에요.')
    u.add('500원은 100원짜리 몇 개와 같을까요?', '5개', ['2개', '10개', '4개'], 'money', dict(items=[[500, 1]]), '100원 5개가 모이면 500원이에요.')
    u.add('100원은 50원짜리 몇 개와 같을까요?', '2개', ['5개', '3개', '10개'], 'money', dict(items=[[100, 1]]), '50원 2개가 모이면 100원이에요.')
    for n in (1, 2): money(u, f'100원 {n}개와 50원 1개는 모두 얼마일까요?', 100 * n + 50, [[100, n], [50, 1]], f'{won(100*n)}에 50원을 더하면 {won(100*n+50)}이에요.', 50)
SHOP = [('🍬', '사탕', 100), ('🍭', '막대사탕', 200), ('🩹', '스티커', 300), ('✏️', '연필', 400), ('🧽', '지우개', 300), ('🍪', '쿠키', 500), ('🥛', '우유', 600), ('🍌', '바나나', 200), ('🍞', '빵', 700), ('🎈', '풍선', 100)]
def shop(u, n, top=1000):
    k = 0
    for a, b in u.shuf([(a, b) for a in SHOP for b in SHOP if a[1] < b[1] and a[2] + b[2] <= top]):
        if k >= n: break
        t = a[2] + b[2]; q = f'{a[1]}{"과" if (ord(a[1][-1])-0xAC00)%28 else "와"} {b[1]}{"을" if (ord(b[1][-1])-0xAC00)%28 else "를"} 사려면 모두 얼마가 필요할까요?'
        c = [t + d for d in (-100, 100, 200) if t + d > 0]
        k += u.add(q, won(t), [won(x) for x in c], 'shop', dict(items=[[a[0], won(a[2])], [b[0], won(b[2])]]), f'{a[2]} + {b[2]} = {t}, 그래서 {won(t)}이에요.')
def change(u, n):
    k = 0
    for (e, nm, p), pay in u.shuf([(x, pay) for x in SHOP for pay in (500, 1000) if pay > x[2]]):
        if k >= n: break
        r = pay - p; c = [r + d for d in (100, -100, 200, -200) if 0 < r + d < 1000][:3]
        k += u.add(f'{won(p)}짜리 {nm}{"을" if (ord(nm[-1])-0xAC00)%28 else "를"} 사고 {won(pay)}을 냈어요. 거스름돈은 얼마일까요?', won(r), [won(x) for x in c], 'shop', dict(items=[[e, won(p)], ['💰', won(pay)]]), f'{pay} - {p} = {r}, 그래서 {won(r)}을 돌려받아요.')
def bills(u):
    for b in (1000, 5000, 10000): u.add('이 지폐는 얼마일까요?', won(b), [won(x) for x in (1000, 5000, 10000, 50000) if x != b], 'money', dict(items=[[b, 1]]), f'이 지폐는 {won(b)}이에요.')
    for n in u.shuf([2, 3, 4, 5]): money(u, f'1,000원짜리가 {n}장 있어요. 모두 얼마일까요?', 1000 * n, [[1000, n]], f'천 원을 {n}번 세면 {won(1000*n)}이에요.', 1000)
    money(u, '1,000원짜리 10장은 모두 얼마일까요?', 10000, [[1000, 10]], '천 원 10장이 모이면 만 원이에요.', 1000)
    money(u, '5,000원짜리 2장은 모두 얼마일까요?', 10000, [[5000, 2]], '5천 원 2장은 만 원이에요.', 1000)
    money(u, '1,000원 1장과 500원 1개는 모두 얼마일까요?', 1500, [[1000, 1], [500, 1]], '1,000원에 500원을 더하면 1,500원이에요.', 100)
def market(u):
    for (e, n, p), have in [(SHOP[5], 400), (SHOP[2], 500), (SHOP[8], 600)]:
        ok = have >= p; u.add(f'{won(have)}으로 {won(p)}짜리 {n}{"을" if (ord(n[-1])-0xAC00)%28 else "를"} 살 수 있을까요?', '살 수 있어요' if ok else '돈이 모자라요', ['돈이 모자라요' if ok else '살 수 있어요'], 'shop', dict(items=[['💰', won(have)], [e, won(p)]]), f'{won(have)}이 {won(p)}보다 {"크니까 살 수 있어요" if ok else "작아서 모자라요"}.')
    shop(u, 3); change(u, 3); u.add('100원짜리 사탕 5개를 사려면 얼마가 필요할까요?', '500원', ['400원', '600원', '1,000원'], 'shop', dict(items=[['🍬', '100원']] * 5), '100원을 5번 세면 500원이에요.')
def calendar(u):
    D = list('월화수목금토일'); Y = [d + '요일' for d in D]
    for i, k in enumerate(u.shuf(range(7))[:6]):
        off, w = ((1, '다음 날'), (-1, '전날'), (2, '이틀 뒤'))[i % 3]; a = Y[(k + off) % 7]
        u.add(f'오늘은 {Y[k]}이에요. {w}은 무슨 요일일까요?' if w != '이틀 뒤' else f'오늘은 {Y[k]}이에요. {w}는 무슨 요일일까요?', a, u.r.sample([y for y in Y if y not in (a, Y[k])], 3), 'row', dict(cells=D), '월, 화, 수, 목, 금, 토, 일 순서로 세어 봐요.')
    for d in u.shuf(range(2, 20))[:3]: u.num(f'오늘은 {d}일이에요. 일주일 뒤는 며칠일까요?', d + 7, 'eq', dict(text=f'📅 {d}일'), f'일주일은 7일이에요. {d} + 7 = {J(d+7,"이에요")}.', 1, 31, unit='일')
    u.num('일주일은 모두 며칠일까요?', 7, 'row', dict(cells=D), '월요일부터 일요일까지 7일이에요.', 3, 12, unit='일')

ORDER = ['한 수를 가르기', '9까지 덧셈하기', '9까지 뺄셈하기', '덧셈과 뺄셈 함께하기', '몇째일까요', '상자, 둥근기둥, 공 모양', '10을 알아봐요', '10 모으기와 가르기', '십몇을 알아봐요', '10개씩 묶어 세기',
  '50까지 수의 순서', '길이 비교하기', '무게, 양, 넓이 비교하기', '60, 70, 80, 90', '99까지의 수', '100까지 순서와 크기', '동전을 알아봐요', '10원을 모으면', '100원을 모으면', '네모, 세모, 동그라미',
  '세 수의 덧셈과 뺄셈', '10이 되는 더하기', '10에서 빼기', '10을 만들어 더하기', '10이 넘는 덧셈', '500원과 100원', '물건 사기', '몇 시일까요', '몇 시 30분일까요', '달력과 요일',
  '십몇에서 빼기', '뺄셈 척척박사', '천 원과 만 원', '거스름돈 받기', '짝수와 홀수', '규칙 찾기', '수 배열의 규칙', '두 자리 수의 덧셈', '두 자리 수의 뺄셈', '시장 놀이']

def build():
    P9 = [(a, b) for a in range(1, 9) for b in range(1, 9) if a + b <= 9]
    M9 = [(a, b) for a in range(2, 10) for b in range(1, a)]
    C10 = [(a, b) for a in range(2, 10) for b in range(2, 10) if 10 < a + b]
    B10 = [(a, b) for a in range(11, 19) for b in range(2, 10) if b > a - 10 and a - b < 10]
    R = []
    def unit(title, fn, *slides):
        u = U(len(R) + 100); fn(u); assert len(u.out) == 10, (title, len(u.out)); R.append(dict(title=title, slides=list(slides), tasks=u.out))
    s = slide
    unit('5까지의 수', lambda u: count(u, 1, 5), s('수를 셀 때는 하나씩 짚으면서 세요. 하나, 둘, 셋!', 'count', n=3, icon='🍎'), s('마지막에 센 수가 모두 몇 개인지 알려 줘요. 모두 5개예요.', 'count', n=5, icon='⭐'), s('하나는 1, 둘은 2, 셋은 3, 넷은 4, 다섯은 5라고 써요.', 'row', cells=[1, 2, 3, 4, 5]))
    unit('9까지의 수', lambda u: count(u, 5, 9), s('5보다 많은 수도 하나씩 세어 봐요. 여섯!', 'count', n=6, icon='🐥'), s('여섯, 일곱, 여덟, 아홉은 이렇게 써요.', 'row', cells=[6, 7, 8, 9]), s('다섯 개를 먼저 세고 이어서 세면 빨라요. 다섯, 여섯, 일곱, 여덟!', 'math_add', a=5, b=3, icon='🍓'))
    def nth(u):
        A = ['🐶', '🐱', '🐰', '🐻', '🐼', '🦊', '🐸', '🐵', '🐷']
        for i in range(30):
            if len(u.out) >= 10: break
            row = u.shuf(A)[:u.r.randrange(5, 8)]; k = u.r.randrange(len(row)); side = '왼쪽' if i % 2 == 0 else '오른쪽'
            p = k + 1 if side == '왼쪽' else len(row) - k
            if i % 4 < 2: u.add(f'{side}에서 {ORD[p]} 동물은 누구일까요?', row[k], u.r.sample([x for x in row if x != row[k]], 3), 'pattern', dict(items=row), f'{side}부터 하나씩 세면 {ORD[p]}에 있어요.')
            else: u.add(f'{row[k]} 동물은 {side}에서 몇째일까요?', ORD[p], [ORD[q] for q in u.shuf([q for q in range(1, len(row) + 1) if q != p])[:3]], 'pattern', dict(items=row), f'{side}부터 세어 보면 {ORD[p]}예요.')
    unit('몇째일까요', nth, s('순서를 말할 때는 첫째, 둘째, 셋째라고 해요.', 'pattern', items=['🐶', '🐱', '🐰']), s('왼쪽에서 셀 때와 오른쪽에서 셀 때 순서가 달라져요.', 'pattern', items=['🐻', '🐼', '🦊', '🐸']), s('곰은 왼쪽에서 첫째, 오른쪽에서는 넷째예요!', 'pattern', items=['🐻', '🐼', '🦊', '🐸']))
    def inc(u):
        u.num('접시에 쿠키가 하나도 없어요. 수로 쓰면 무엇일까요?', 0, 'eq', dict(text='🍽️'), '아무것도 없는 것을 0이라 쓰고 영이라고 읽어요.', 0, 9); next_nums(u, 1, 9, 9)
    unit('1 큰 수와 1 작은 수', inc, s('수를 차례로 놓으면 오른쪽으로 갈수록 1씩 커져요.', 'row', cells=[3, 4, 5, 6]), s('4보다 1 큰 수는 5, 4보다 1 작은 수는 3이에요.', 'row', cells=[3, 4, 5]), s('아무것도 없는 것은 0이라고 써요. 영이라고 읽어요.', 'eq', text='0'))
    unit('어느 수가 더 클까요', lambda u: bigger(u, 1, 9, 10, 'groups'), s('하나씩 짝을 지어 보면 어느 쪽이 많은지 알 수 있어요.', 'groups', a=['🍎', 5], b=['🍊', 3]), s('남는 쪽이 더 많아요. 5는 3보다 커요.', 'nums', items=[5, 3]), s('수를 차례로 놓았을 때 뒤에 있는 수가 더 커요.', 'row', cells=[3, 4, 5]))
    unit('상자, 둥근기둥, 공 모양', lambda u: shapes(u, 'solid'), s('상자 모양은 평평한 면이 있어서 잘 쌓을 수 있어요.', 'solid', items=['box']), s('둥근기둥 모양은 눕히면 데굴데굴 굴러가요.', 'solid', items=['cyl']), s('공 모양은 어느 쪽으로도 잘 굴러가요.', 'solid', items=['ball']))
    unit('두 수를 모으기', lambda u: split(u, range(3, 10), 10, 'join'), s('두 수를 하나로 합치는 것을 모으기라고 해요.', 'math_add', a=2, b=3, icon='🍬'), s('2와 3을 모으면 5가 돼요.', 'math_split', whole=5, left=2, right=3), s('1과 4를 모아도 5가 돼요. 모으는 방법은 여러 가지예요.', 'math_split', whole=5, left=1, right=4))
    unit('한 수를 가르기', lambda u: split(u, range(3, 10), 10, 'split'), s('한 수를 두 수로 나누는 것을 가르기라고 해요.', 'count', n=6, icon='🍪'), s('6은 2와 4로 가를 수 있어요.', 'math_split', whole=6, left=2, right=4), s('6은 3과 3으로도 가를 수 있어요.', 'math_split', whole=6, left=3, right=3))
    unit('덧셈이 뭐예요', lambda u: add_pics(u, [p for p in u.shuf(P9) if sum(p) <= 6], 10), s('있던 것에 더 보태면 수가 커져요. 이것이 더하기예요.', 'math_add', a=3, b=2, icon='🍎'), s('3 더하기 2는 이렇게 써요. 가운데 표시가 더하기예요.', 'eq', text='3 + 2'), s('모두 세어 보면 5! 3 더하기 2는 5예요.', 'eq', text='3 + 2 = 5'))
    unit('9까지 덧셈하기', lambda u: add_pics(u, [p for p in u.shuf(P9) if sum(p) >= 5], 10), s('4 더하기 3은 4 다음부터 세 번 더 세요. 다섯, 여섯, 일곱!', 'math_add', a=4, b=3, icon='⭐'), s('순서를 바꿔 더해도 답은 같아요.', 'eq', text='4 + 3 = 3 + 4'), s('큰 수부터 이어 세면 더 쉬워요. 2 더하기 6은 6부터 세어 봐요.', 'eq', text='6 + 2 = 8'))
    unit('뺄셈이 뭐예요', lambda u: sub_pics(u, [p for p in u.shuf(M9) if p[0] <= 6], 10), s('있던 것에서 덜어 내면 수가 작아져요. 이것이 빼기예요.', 'math_sub', a=5, b=2, icon='🍓'), s('5 빼기 2는 이렇게 써요. 가운데 표시가 빼기예요.', 'eq', text='5 - 2'), s('남은 것을 세어 보면 3! 5 빼기 2는 3이에요.', 'eq', text='5 - 2 = 3'))
    unit('9까지 뺄셈하기', lambda u: sub_pics(u, [p for p in u.shuf(M9) if p[0] >= 6], 10), s('8 빼기 3은 8부터 거꾸로 세 번 세요. 일곱, 여섯, 다섯!', 'math_sub', a=8, b=3, icon='🍪'), s('두 수의 차이를 알고 싶을 때도 빼기를 해요.', 'groups', a=['🍎', 6], b=['🍊', 4]), s('사과가 귤보다 2개 더 많아요.', 'eq', text='6 - 4 = 2'))
    def mix(u):
        u.num('5 + 0의 값은 얼마일까요?', 5, 'eq', dict(text='5 + 0'), '0을 더하면 그대로예요.', 0, 9); u.num('7 - 0의 값은 얼마일까요?', 7, 'eq', dict(text='7 - 0'), '0을 빼면 그대로예요.', 0, 9); u.num('4 - 4의 값은 얼마일까요?', 0, 'math_sub', dict(a=4, b=4, icon='🍬'), '모두 빼면 아무것도 남지 않아 0이에요.', 0, 9)
        add_pics(u, u.shuf(P9), 4); sub_pics(u, u.shuf(M9), 3); u.r.shuffle(u.out)
    unit('덧셈과 뺄셈 함께하기', mix, s('늘어나면 더하기, 줄어들면 빼기예요.', 'math_add', a=2, b=4, icon='🎈'), s('0을 더하거나 빼면 수가 그대로예요.', 'eq', text='5 + 0 = 5'), s('같은 수를 빼면 0이 돼요.', 'eq', text='4 - 4 = 0'))
    C = ['#e89b55', '#7bb2cf', '#7ebc99', '#df959d']
    def length(u):
        names = [('연필', '크레파스', '자'), ('기차', '버스', '자전거'), ('뱀', '지렁이', '애벌레'), ('당근', '오이', '고추'), ('빨대', '젓가락', '이쑤시개')]
        for i, (a, b, c) in enumerate(names):
            L = u.shuf([9, 6, 3]); it = [[n, l, C[j]] for j, (n, l) in enumerate(zip((a, b, c), L))]
            by = sorted(it, key=lambda x: x[1]); N = [x[0] for x in it]
            u.add('가장 긴 것은 무엇일까요?', by[2][0], [n for n in N if n != by[2][0]], 'bars', dict(items=it), '왼쪽 끝을 맞추고 오른쪽 끝을 보면 알 수 있어요.')
            u.add('가장 짧은 것은 무엇일까요?', by[0][0], [n for n in N if n != by[0][0]], 'bars', dict(items=it), '오른쪽 끝이 가장 모자란 것이 가장 짧아요.')
    unit('길이 비교하기', length, s('길이를 비교할 때는 한쪽 끝을 똑같이 맞춰요.', 'bars', items=[['연필', 8, C[0]], ['지우개', 3, C[1]]]), s('연필은 지우개보다 더 길어요. 지우개는 더 짧아요.', 'bars', items=[['연필', 8, C[0]], ['지우개', 3, C[1]]]), s('셋을 비교할 때는 가장 길다, 가장 짧다라고 말해요.', 'bars', items=[['끈', 5, C[0]], ['줄넘기', 9, C[1]], ['실', 3, C[2]]]))
    def weigh(u):
        H = [('🐘', '코끼리', '🐭', '생쥐'), ('🚗', '자동차', '🚲', '자전거'), ('🍉', '수박', '🍓', '딸기'), ('🎒', '책가방', '✏️', '연필'), ('🐻', '곰', '🐥', '병아리')]
        for i, (e1, n1, e2, n2) in enumerate(H):
            l, r = ((e1, n1), (e2, n2)) if i % 2 else ((e2, n2), (e1, n1)); heavy = 'l' if i % 2 else 'r'; q = '무거운' if i % 3 != 2 else '가벼운'; a = n1 if q == '무거운' else n2
            u.add(f'더 {q} 것은 무엇일까요?', a, [n1 if a == n2 else n2], 'scale', dict(l=l[0], r=r[0], heavy=heavy), '시소에서 아래로 내려간 쪽이 더 무거워요.')
        for lv in ([8, 3, 5], [2, 6, 9], [4, 9, 6]):
            big = '가나다'[lv.index(max(lv))]; u.add('물이 가장 많이 담긴 컵은 무엇일까요?', big + ' 컵', [x + ' 컵' for x in '가나다' if x != big], 'cups', dict(levels=lv), '물의 높이가 가장 높은 컵에 가장 많이 담겼어요.')
        lv = [7, 2, 5]; u.add('물이 가장 적게 담긴 컵은 무엇일까요?', '나 컵', ['가 컵', '다 컵'], 'cups', dict(levels=lv), '물의 높이가 가장 낮은 컵이에요.')
        u.add('더 넓은 것은 무엇일까요?', '운동장', ['교실'], 'eq', dict(text='🏟️ 🏫'), '운동장은 교실보다 훨씬 넓어요.')
    unit('무게, 양, 넓이 비교하기', weigh, s('시소는 무거운 쪽이 아래로 내려가요.', 'scale', l='🐘', r='🐭', heavy='l'), s('같은 컵에서는 물이 높이 올라온 쪽이 더 많아요.', 'cups', levels=[8, 3]), s('넓이는 겹쳐 보아서 남는 쪽이 더 넓어요.', 'eq', text='📰 > ✉️'))
    def ten(u):
        for f in u.shuf(range(1, 10))[:7]: u.num('몇 칸을 더 채우면 10이 될까요?', 10 - f, 'math_ten', dict(filled=f), f'{f}칸에 {10-f}칸을 더 채우면 10이에요.', 0, 10)
        u.num('9보다 1 큰 수는 무엇일까요?', 10, 'row', dict(cells=[8, 9, '?']), '9 다음 수는 10이에요.', 7, 13); u.add('10을 읽는 방법이 아닌 것은 무엇일까요?', '아홉', ['십', '열'], 'eq', dict(text='10'), '10은 십 또는 열이라고 읽어요.'); u.num('모두 몇 개일까요?', 10, 'count', dict(n=10, icon='🍓'), '다섯 개씩 두 줄이면 10개예요.', 7, 13)
    unit('10을 알아봐요', ten, s('9보다 1 큰 수를 10이라고 해요.', 'row', cells=[7, 8, 9, 10]), s('10은 십 또는 열이라고 읽어요.', 'count', n=10, icon='🐞'), s('10칸 상자가 가득 차면 10이에요. 7칸이면 3칸이 더 필요해요.', 'math_ten', filled=7))
    unit('10 모으기와 가르기', lambda u: split(u, [10], 9) or u.num('10은 5와 몇으로 가를 수 있을까요? 손가락으로 생각해 봐요.', 5, 'math_split', dict(whole=10, left=5, right='?'), '한 손에 5개씩, 두 손은 10개예요.', 0, 10), s('모아서 10이 되는 짝꿍 수가 있어요.', 'math_split', whole=10, left=7, right=3), s('1과 9, 2와 8, 3과 7, 4와 6, 5와 5가 짝꿍이에요.', 'math_split', whole=10, left=4, right=6), s('두 손의 손가락을 접어 보면 쉽게 찾을 수 있어요.', 'math_split', whole=10, left=5, right=5))
    def teen(u):
        tens_q(u, range(11, 20), 7)
        for x in u.shuf(range(11, 20))[:3]: u.add(f'{x}{"을" if bat(x) else "를"} 바르게 읽은 것은 무엇일까요?', sino(x), [sino(y) for y in u.shuf([y for y in range(11, 20) if y != x])[:3]], 'eq', dict(text=str(x)), f'{J(x,"은는")} {sino(x)}{"이라고" if bat(x) else "라고"} 읽어요.')
    unit('십몇을 알아봐요', teen, s('10개를 한 묶음으로 묶으면 세기 쉬워요.', 'tens', t=1, o=0), s('10개 한 묶음과 낱개 3개는 13이에요.', 'tens', t=1, o=3), s('13은 십삼 또는 열셋이라고 읽어요.', 'eq', text='13'))
    unit('10개씩 묶어 세기', lambda u: tens_q(u, range(20, 51), 10), s('10개씩 2묶음은 20이에요. 이십 또는 스물이라고 읽어요.', 'tens', t=2, o=0), s('10개씩 3묶음과 낱개 4개는 34예요.', 'tens', t=3, o=4), s('앞의 수는 묶음, 뒤의 수는 낱개를 나타내요.', 'eq', text='34'))
    unit('50까지 수의 순서', lambda u: (next_nums(u, 11, 48, 4), seq(u, range(11, 45), 1, 3), bigger(u, 11, 50, 3)), s('수를 차례로 쓰면 1씩 커져요. 29 다음은 30이에요.', 'row', cells=[28, 29, 30, 31]), s('크기를 비교할 때는 10개씩 묶음을 먼저 봐요.', 'nums', items=[42, 35]), s('묶음 수가 같으면 낱개를 비교해요. 37이 34보다 커요.', 'nums', items=[37, 34]))
    def dec(u):
        for x in u.shuf([60, 70, 80, 90]): t = x // 10; u.num('모형이 나타내는 수는 무엇일까요?', x, 'tens', dict(t=t, o=0), f'10개씩 {t}묶음은 {J(x,"이에요")}.', 10, 100, 10)
        for x in u.shuf([60, 70, 80, 90]): u.add(f'{x}을 우리말로 읽으면 무엇일까요?', NAT[x], [NAT[y] for y in (60, 70, 80, 90) if y != x], 'eq', dict(text=str(x)), f'{x}은 {sino(x)} 또는 {NAT[x]}이라고 읽어요.')
        seq(u, [10, 20, 30, 40, 50], 10, 2)
    unit('60, 70, 80, 90', dec, s('10개씩 6묶음은 60이에요. 육십 또는 예순이라고 읽어요.', 'tens', t=6, o=0), s('70은 일흔, 80은 여든, 90은 아흔이에요.', 'row', cells=[70, 80, 90]), s('10씩 뛰어 세면 10, 20, 30, 40, 50이에요.', 'row', cells=[10, 20, 30, 40, 50]))
    unit('99까지의 수', lambda u: tens_q(u, range(51, 100), 10), s('10개씩 7묶음과 낱개 5개는 75예요.', 'tens', t=7, o=5), s('75는 칠십오 또는 일흔다섯이라고 읽어요.', 'eq', text='75'), s('57과 75는 달라요! 앞의 수가 묶음이에요.', 'nums', items=[57, 75]))
    unit('100까지 순서와 크기', lambda u: (u.num('99보다 1 큰 수는 무엇일까요?', 100, 'row', dict(cells=[98, 99, '?']), '99보다 1 큰 수는 100이고 백이라고 읽어요.', 96, 103), next_nums(u, 51, 97, 4), bigger(u, 51, 99, 5)), s('99보다 1 큰 수는 100이에요. 백이라고 읽어요.', 'row', cells=[97, 98, 99, 100]), s('큰 수를 비교할 때도 10개씩 묶음을 먼저 봐요.', 'nums', items=[83, 79]), s('더 큰 수 쪽으로 입을 벌린 표시를 써요.', 'eq', text='83 > 79'))
    def even(u):
        for i, x in enumerate(u.shuf(range(1, 21))[:6]): u.add(f'{J(x,"은는")} 짝수일까요, 홀수일까요?', '짝수' if x % 2 == 0 else '홀수', ['홀수' if x % 2 == 0 else '짝수'], 'pairs', dict(n=x), f'둘씩 짝을 지으면 {"남는 것이 없어서 짝수" if x%2==0 else "하나가 남아서 홀수"}예요.')
        for i in range(4):
            ev = i % 2 == 0; a = u.r.choice([x for x in range(2, 21) if (x % 2 == 0) == ev]); w = u.r.sample([x for x in range(1, 21) if (x % 2 == 0) != ev], 2)
            u.add(f'{"짝수" if ev else "홀수"}는 무엇일까요?', a, w, 'nums', dict(items=u.shuf([a] + w)), f'{J(a,"은는")} 둘씩 짝을 지으면 {"남지 않아요" if ev else "하나가 남아요"}.')
    unit('짝수와 홀수', even, s('둘씩 짝을 지어 남는 것이 없으면 짝수예요.', 'pairs', n=6), s('둘씩 짝을 지어 하나가 남으면 홀수예요.', 'pairs', n=7), s('2, 4, 6, 8, 10은 짝수예요. 1, 3, 5, 7, 9는 홀수예요.', 'row', cells=[2, 4, 6, 8, 10]))
    def three(u, op, n=10):
        L = [(a, b, c) for a in range(1, 10) for b in range(1, 5) for c in range(1, 5) if (a + b + c <= 9 if op == '+' else a >= 5 and a - b - c >= 0)]
        for a, b, c in u.shuf(L)[:n]:
            m = a + b if op == '+' else a - b; r = m + c if op == '+' else m - c
            u.num(f'{a} {op} {b} {op} {c}의 값은 얼마일까요?', r, 'eq', dict(text=f'{a} {op} {b} {op} {c}'), f'앞에서부터 {a} {op} {b} = {m}, {m} {op} {c} = {J(r,"이에요")}.', 0, 12)
    unit('세 수의 덧셈', lambda u: three(u, '+'), s('세 수를 더할 때는 앞의 두 수를 먼저 더해요.', 'eq', text='2 + 3 + 1'), s('2 더하기 3은 5예요.', 'math_add', a=2, b=3, icon='🍎'), s('5에 1을 더 더하면 6이에요!', 'eq', text='5 + 1 = 6'))
    unit('세 수의 뺄셈', lambda u: three(u, '-'), s('세 수의 뺄셈은 꼭 앞에서부터 차례로 해요.', 'eq', text='8 - 2 - 3'), s('8 빼기 2는 6이에요.', 'math_sub', a=8, b=2, icon='🍪'), s('6에서 3을 더 빼면 3이에요!', 'eq', text='6 - 3 = 3'))
    def mk10(u):
        for i, a in enumerate(u.shuf(range(1, 10))): 
            if i < 5: u.num(f'{a} + ? = 10, 물음표에 들어갈 수는?', 10 - a, 'math_ten', dict(filled=a), f'{J(a,"과와")} {J(10-a,"을를")} 더하면 10이에요.', 0, 10)
        for a in u.shuf([(1, 9), (2, 8), (3, 7), (4, 6), (5, 5)])[:2]: u.num(f'{a[0]} + {a[1]}의 값은 얼마일까요?', 10, 'tenadd', dict(a=a[0], b=a[1]), '10칸이 가득 차서 10이에요.', 7, 13)
        for a, b, c in u.shuf([(8, 2, 3), (6, 4, 5), (7, 3, 2), (9, 1, 6), (5, 5, 4)])[:3]: u.num(f'{a} + {b} + {c}의 값은 얼마일까요?', 10 + c, 'eq', dict(text=f'{a} + {b} + {c}'), f'{a} + {b} = 10, 10에 {J(c,"을를")} 더하면 {J(10+c,"이에요")}.', 8, 20)
    unit('10이 되는 더하기', mk10, s('10칸 상자를 가득 채우면 10이에요. 6칸에 4칸을 더 채워요.', 'tenadd', a=6, b=4), s('10이 되는 짝꿍을 외워 두면 덧셈이 빨라져요.', 'math_split', whole=10, left=8, right=2), s('세 수를 더할 때 10이 되는 두 수를 먼저 더하면 쉬워요.', 'eq', text='7 + 3 + 5 = 15'))
    def from10(u):
        for b in u.shuf(range(1, 10)): u.num([f'10 - {b}의 값은 얼마일까요?', f'풍선 10개 중에서 {b}개가 날아갔어요. 몇 개가 남았을까요?'][b % 2], 10 - b, 'math_sub', dict(a=10, b=b, icon='🎈'), f'{J(b,"과와")} {J(10-b,"이가")} 모여 10이니까 {J(10-b,"이에요")}.', 0, 10)
        u.num('10 - ? = 3, 물음표에 들어갈 수는?', 7, 'math_split', dict(whole=10, left=3, right='?'), '3과 7을 모으면 10이에요.', 0, 10)
    unit('10에서 빼기', from10, s('10에서 4를 빼면 6이 남아요.', 'math_sub', a=10, b=4, icon='🎈'), s('4의 짝꿍이 6이라는 걸 떠올리면 금방 알 수 있어요.', 'math_split', whole=10, left=4, right=6), s('덧셈을 거꾸로 하면 뺄셈이 돼요.', 'eq', text='6 + 4 = 10,  10 - 4 = 6'))
    unit('10을 만들어 더하기', lambda u: add_pics(u, [p for p in u.shuf(C10) if p[0] >= 8], 10, True), s('9 더하기 3은 9에 1을 먼저 주어 10을 만들어요.', 'tenadd', a=9, b=3), s('3은 1과 2로 가를 수 있어요. 1을 9에게 줘요.', 'math_split', whole=3, left=1, right=2), s('10과 남은 2를 더하면 12예요!', 'eq', text='10 + 2 = 12'))
    unit('네모, 세모, 동그라미', lambda u: shapes(u, 'flat'), s('네모는 곧은 선이 4개, 뾰족한 곳이 4군데예요.', 'flat', items=['sq']), s('세모는 곧은 선이 3개, 뾰족한 곳이 3군데예요.', 'flat', items=['tri']), s('동그라미는 뾰족한 곳이 없고 둥글어요.', 'flat', items=['cir']))
    unit('몇 시일까요', lambda u: clocks(u, [0], 10), s('짧은바늘은 시, 긴바늘은 분을 알려 줘요.', 'clock', hour=3, minute=0), s('긴바늘이 12를 가리키면 정확히 몇 시예요.', 'clock', hour=7, minute=0), s('짧은바늘이 가리키는 수를 읽어요. 지금은 10시예요.', 'clock', hour=10, minute=0))
    unit('몇 시 30분일까요', lambda u: clocks(u, [30], 10), s('긴바늘이 6을 가리키면 30분이에요.', 'clock', hour=2, minute=30), s('짧은바늘은 두 수의 가운데에 있어요. 지나온 수를 읽어요.', 'clock', hour=2, minute=30), s('짧은바늘이 8과 9 사이니까 8시 30분이에요.', 'clock', hour=8, minute=30))
    unit('10이 넘는 덧셈', lambda u: add_pics(u, [p for p in u.shuf(C10) if p[0] in (6, 7)], 10, True), s('7 더하기 5는 7에 3을 주어 10을 만들어요.', 'tenadd', a=7, b=5), s('5를 3과 2로 갈라서 3을 7에게 줘요.', 'math_split', whole=5, left=3, right=2), s('10에 남은 2를 더하면 12예요.', 'eq', text='7 + 5 = 12'))
    unit('덧셈 척척박사', lambda u: add_pics(u, [p for p in u.shuf(C10) if p[0] <= 5 or p[0] == p[1]], 10, True), s('작은 수에 큰 수를 더할 때는 큰 수를 10으로 만들어도 돼요.', 'tenadd', a=9, b=4), s('순서를 바꿔도 답이 같으니까요.', 'eq', text='4 + 9 = 9 + 4'), s('같은 수끼리의 덧셈도 알아 두면 좋아요.', 'eq', text='6 + 6 = 12'))
    unit('십몇에서 빼기', lambda u: sub_pics(u, [p for p in u.shuf(B10) if p[0] <= 14], 10, True), s('12 빼기 5는 먼저 2를 빼서 10을 만들어요.', 'tensub', a=12, b=2), s('5는 2와 3으로 가를 수 있어요. 3을 더 빼야 해요.', 'math_split', whole=5, left=2, right=3), s('10에서 3을 빼면 7이에요!', 'eq', text='12 - 5 = 7'))
    unit('뺄셈 척척박사', lambda u: sub_pics(u, [p for p in u.shuf(B10) if p[0] >= 13], 10, True), s('15 빼기 8은 10에서 8을 먼저 빼는 방법도 있어요.', 'tens', t=1, o=5), s('10에서 8을 빼면 2가 남아요.', 'eq', text='10 - 8 = 2'), s('남은 2와 낱개 5를 더하면 7이에요!', 'eq', text='2 + 5 = 7'))
    unit('규칙 찾기', lambda u: patterns(u, 10), s('같은 순서가 되풀이되는 것을 규칙이라고 해요.', 'pattern', items=['🍎', '🍌', '🍎', '🍌', '🍎']), s('사과, 바나나가 되풀이되니 다음은 바나나예요.', 'pattern', items=['🍎', '🍌', '🍎', '🍌', '🍎', '🍌']), s('두 번 나오고 바뀌는 규칙도 있어요.', 'pattern', items=['⭐', '⭐', '🌙', '⭐', '⭐', '🌙']))
    unit('수 배열의 규칙', lambda u: (seq(u, range(1, 40), 2, 3), seq(u, [5, 10, 15, 20, 25, 30], 5, 2), seq(u, range(1, 50), 10, 3), seq(u, range(20, 90), -1, 2)), s('수도 규칙이 있어요. 2씩 커지고 있어요.', 'row', cells=[2, 4, 6, 8, 10]), s('10씩 커지면 묶음의 수만 하나씩 커져요.', 'row', cells=[3, 13, 23, 33, 43]), s('거꾸로 1씩 작아지는 규칙도 있어요.', 'row', cells=[20, 19, 18, 17, 16]))
    unit('두 자리 수의 덧셈', lambda u: two_digit(u, '+', 10), s('낱개는 낱개끼리, 묶음은 묶음끼리 더해요.', 'tens', t=2, o=3, op='+', t2=1, o2=4), s('낱개 3과 4를 더하면 7, 묶음 2와 1을 더하면 3이에요.', 'tens', t=3, o=7), s('그래서 23 더하기 14는 37이에요.', 'eq', text='23 + 14 = 37'))
    unit('두 자리 수의 뺄셈', lambda u: two_digit(u, '-', 10), s('낱개는 낱개끼리, 묶음은 묶음끼리 빼요.', 'tens', t=3, o=6, op='-', t2=1, o2=2), s('낱개 6에서 2를 빼면 4, 묶음 3에서 1을 빼면 2예요.', 'tens', t=2, o=4), s('그래서 36 빼기 12는 24예요. 이제 1학년 수학 준비 끝!', 'eq', text='36 - 12 = 24'))
    unit('세 수의 덧셈과 뺄셈', lambda u: (three(u, '+', 5), three(u, '-', 5)), s('세 수를 계산할 때는 앞에서부터 차례로 해요.', 'eq', text='2 + 3 + 1'), s('2 더하기 3은 5, 5 더하기 1은 6이에요.', 'eq', text='5 + 1 = 6'), s('뺄셈도 앞에서부터! 8 빼기 2는 6, 6 빼기 3은 3이에요.', 'eq', text='8 - 2 - 3 = 3'))
    unit('동전을 알아봐요', coins, s('물건을 살 때는 돈을 내요. 이건 10원과 50원이에요.', 'money', items=[[10, 1], [50, 1]]), s('이건 100원과 500원이에요. 500원이 가장 큰 동전이에요.', 'money', items=[[100, 1], [500, 1]]), s('동전에 쓰인 수가 클수록 더 큰 돈이에요.', 'money', items=[[10, 1], [50, 1], [100, 1], [500, 1]]))
    unit('10원을 모으면', lambda u: same_coin(u, 10, '십'), s('10원짜리는 10씩 뛰어 세요. 10, 20, 30!', 'money', items=[[10, 3]]), s('10원 10개를 세어 봐요. 10, 20, 30, 그리고 100!', 'money', items=[[10, 10]]), s('10원 10개는 100원 1개와 같아요.', 'money', items=[[100, 1]]))
    unit('100원을 모으면', lambda u: same_coin(u, 100, '백'), s('100원짜리는 100씩 뛰어 세요. 100, 200, 300!', 'money', items=[[100, 3]]), s('100원이 10개 모이면 얼마일까요? 백 원씩 열 번!', 'money', items=[[100, 10]]), s('100원 10개는 1,000원 1장과 같아요. 천 원이에요!', 'money', items=[[1000, 1]]))
    unit('500원과 100원', five, s('100원 5개를 모으면 500원이에요.', 'money', items=[[100, 5]]), s('그래서 500원 1개는 100원 5개와 같은 돈이에요.', 'money', items=[[500, 1]]), s('500원과 100원 2개는 500, 600, 700! 700원이에요.', 'money', items=[[500, 1], [100, 2]]))
    unit('물건 사기', lambda u: shop(u, 10), s('물건마다 값이 있어요. 값만큼 돈을 내면 살 수 있어요.', 'shop', items=[['🍬', '100원'], ['🍪', '500원']]), s('두 개를 사려면 두 값을 더해요. 1 더하기 5처럼 생각하면 쉬워요.', 'eq', text='100 + 500 = 600'), s('사탕과 쿠키를 사려면 600원이 필요해요.', 'money', items=[[500, 1], [100, 1]]))
    unit('천 원과 만 원', bills, s('종이로 된 돈은 지폐라고 해요. 이건 천 원이에요.', 'money', items=[[1000, 1]]), s('천 원 5장은 오천 원과 같아요.', 'money', items=[[1000, 5]]), s('천 원 10장이 모이면 만 원이에요!', 'money', items=[[10000, 1]]))
    unit('거스름돈 받기', lambda u: change(u, 10), s('물건값보다 돈을 많이 내면 남은 돈을 돌려받아요. 이것이 거스름돈이에요.', 'shop', items=[['🍌', '200원'], ['💰', '500원']]), s('낸 돈에서 물건값을 빼요. 5 빼기 2처럼 생각하면 쉬워요.', 'eq', text='500 - 200 = 300'), s('거스름돈은 300원이에요. 100원짜리 3개를 받아요.', 'money', items=[[100, 3]]))
    unit('달력과 요일', calendar, s('일주일은 월, 화, 수, 목, 금, 토, 일이에요.', 'row', cells=list('월화수목금토일')), s('일요일 다음은 다시 월요일이에요. 빙글빙글 돌아요.', 'row', cells=['토', '일', '월', '화']), s('일주일은 7일이에요. 3일에서 일주일 뒤는 10일이에요.', 'eq', text='3 + 7 = 10'))
    unit('시장 놀이', market, s('가진 돈이 물건값보다 많거나 같으면 살 수 있어요.', 'shop', items=[['💰', '500원'], ['🩹', '300원']]), s('여러 개를 살 때는 더하고, 거스름돈은 빼요.', 'eq', text='더하기 ➕  빼기 ➖'), s('이제 배운 것을 모두 써서 시장 놀이를 해 봐요!', 'shop', items=[['🍬', '100원'], ['🍞', '700원'], ['🥛', '600원']]))
    by = {x['title']: x for x in R}; assert len(ORDER) == 40 == len(set(ORDER)); return [by[t] for t in ORDER]
