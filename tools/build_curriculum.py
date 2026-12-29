"""Builds data/curriculum.json and data/stories.json.  Run: python tools/build_curriculum.py"""
import json, random, collections, pathlib
from math_units import build as build_math
T = pathlib.Path(__file__).parent; D = T.parent / 'data'
def lines(p): return [l.rstrip('\n').split('|') for f in sorted((T / 'content').glob(p)) for l in f.read_text(encoding='utf-8').splitlines() if l.strip()]
R = random.Random(2026)
def choice(subject, prompt, ans, wrongs, explain='', **kw):
    c = [ans] + list(wrongs); assert len(set(c)) == len(c), (prompt, c); R.shuffle(c)
    return dict(type='choice', subject=subject, prompt=prompt, choices=c, answer=ans, explain=explain or f'정답은 "{ans}"', **kw)
old = json.loads((T / 'content' / 'base-40d.json').read_text(encoding='utf-8'))['days']
CARDS = {'play_together','tidy_up','deep_breath','greeting','wait_line','ask_teacher','share_toy','raise_hand','apologize','help_friend','listen_friend','conflict_rps','school_ready'}

# mind & school life
mind = []; seen = set()
for x in old:
    for t in x['tasks']:
        if t['subject'] in ('감정·교우', '학교생활') and t['prompt'] not in seen and '40일 미션' not in t['prompt']:
            seen.add(t['prompt']); mind.append({k: v for k, v in t.items() if k != 'id'} | {'subject': '마음·학교'})
for card, q, a, *rest in lines('mind*.txt'):
    if q in seen: continue
    seen.add(q); kw = {'visualCard': card} if card in CARDS else {'scene': card}
    mind.append(choice('마음·학교', q, a, rest[:2], rest[2] if len(rest) > 2 else '', **kw))
R.shuffle(mind); assert len(mind) >= 400, len(mind)
quiz = [choice('상식퀴즈', q, a, [w1, w2], e, scene=s) for s, q, a, w1, w2, e in lines('trivia*.txt')]; R.shuffle(quiz); assert len(quiz) == 400

# hangul
reads = lines('reads.txt'); spell = lines('spelling.txt'); pairs = lines('pairs.txt'); sents = lines('sentences.txt')
WORDS = (T / 'content' / 'words.txt').read_text(encoding='utf-8').split(); assert len(WORDS) == 80 == len(set(WORDS))
R.shuffle(pairs); R.shuffle(sents)
def q_pair(p):
    if p[0] == 'opp': return choice('한글', f'"{p[1]}"의 반대말은 무엇일까요?', p[2], p[3:5], f'"{p[1]}"의 반대말은 "{p[2]}"예요.' if p[2][-1] not in '밤뒤밖' else f'"{p[1]}"의 반대말은 "{p[2]}"', visualCard='eq', visual=dict(text=f'{p[1]} ↔ ?'))
    e, s = p[1].split(' ', 1); return choice('한글', f'빈칸에 어울리는 말은? {s}', p[2], p[3:5], s.replace('( )', p[2]), scene=e)
def q_sent(p):
    k = p[0]
    if k in ('josa', 'punc'):
        q = '빈칸에 알맞은 말은 무엇일까요?' if k == 'josa' else '빈칸에 알맞은 문장 부호는 무엇일까요?'
        names = {'.': '마침표 .', '?': '물음표 ?', '!': '느낌표 !', ',': '쉼표 ,'}
        a, *w = [names.get(x, x) for x in p[2:5]]
        full = p[1].replace('( )', p[2]) if k == 'josa' else p[1].replace(' ( )', p[2]).replace('( )', p[2])
        return choice('한글', q, a, w, full, visualCard='eq', visual=dict(text=p[1].replace('( )', '□')))
    if k == 'order': return choice('한글', '낱말을 바르게 이은 문장은 무엇일까요?', p[2], p[3:5], p[2], visualCard='eq', visual=dict(text=p[1]))
    if k == 'space': return choice('한글', '띄어쓰기를 바르게 한 문장은 무엇일까요?', p[2], p[3:5], p[2], visualCard='eq', visual=dict(text=p[1]))
    return choice('한글', p[1], p[2], p[3:5], '', scene='🙇' if k == 'who' else '🤔')
def q_word(w, hard, memory): return dict(type='trace_word', subject='한글', target=w, memory=memory, writingMode='normal' if hard else 'light')
def q_spell(s, a, w): return choice('한글', '빈칸에 들어갈 바르게 쓴 낱말은?', a, [w], s.replace('○', a), visualCard='eq', visual=dict(text=s.replace('○', '□')))

math = build_math(); days = []
for i in range(40):
    o = old[i]; rd = next(t for t in o['tasks'] if t['type'] == 'read_text'); w1_, w2_ = WORDS[i * 2:i * 2 + 2]; hard = i >= 28
    text, q, a, w1, w2 = reads[i]; ss = [x.strip() for x in text.split(' / ')]
    r2 = dict(type='read_text', subject='한글', mode='paragraph', scene='📗', sentences=ss)
    comp = choice('한글', q, a, [w1, w2], '글을 다시 읽어 보면 답이 있어요.', passage=ss)
    H = [rd, q_word(w1_, hard, False), q_spell(*spell[i]), r2, comp, q_word(w2_, hard, False), q_pair(pairs[i]), q_word(w1_, hard, True), q_sent(sents[i]), q_word(w2_, hard, True)]
    H = [{k: v for k, v in t.items() if k != 'id'} for t in H]
    sec = dict(hangul=H, math=math[i]['tasks'], mind=mind[i * 10:i * 10 + 10], quiz=quiz[i * 10:i * 10 + 10])
    for k, L in sec.items():
        assert len(L) == 10, (i, k, len(L))
        for n, t in enumerate(L):
            t['id'] = f'd{i+1}-{k[0]}{n+1}' if k != 'math' else f'd{i+1}-n{n+1}'
            if t['type'] == 'choice': assert t['answer'] in t['choices'] and len(set(t['choices'])) == len(t['choices']), t
    days.append(dict(day=i + 1, week=i // 5 + 1, title=math[i]['title'], concept=math[i]['slides'], sections=sec))
S = []
for l in (T / 'stories.txt').read_text(encoding='utf-8').splitlines():
    a, en = l.split('|'); vid, ln, ko = a.split(' ', 2); assert len(vid) == 11; S.append(dict(id=vid, len=ln, ko=ko, en=en))
assert len({s['id'] for s in S}) == 68 == len(S)
dump = lambda p, o: (D / p).write_text(json.dumps(o, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
dump('curriculum.json', dict(version=2, days=days)); dump('stories.json', S)
print('tasks', sum(len(L) for d in days for L in d['sections'].values()), 'size', (D / 'curriculum.json').stat().st_size)
