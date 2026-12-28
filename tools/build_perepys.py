"""Перепис 1921 року: doslidzhennia/perepys-1921/*.json -> public/data/perepys.json

Рядок мешканця в джерелі – вільний текст: «Панько (син), 1899». Тут його розкладено на ім'я, роль, дату,
рік і стать. Чого не вдалося визначити напевно, лишається порожнім, а не вгадується.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'doslidzhennia' / 'perepys-1921'
OUT = ROOT / 'public' / 'data' / 'perepys.json'

FEMALE_ROLE = re.compile(
    r'\b(дочка|донька|доньки|дружина|сестра|мати|теща|онука|онучка|внучка|невістка|служниця|вдова|власниця|наймачка|піднаймачка|'
    r'своячка|небога|племінниця|пасербиця|падчерка|падчерица|вихованка|зовиця|швагрова|господиня|бабуся|квартирантка|гостя|'
    r'заміжня|незаміжня|неодружена|кухарка|мешканка|співмешканка|свекруха|тітка|кузина|удова|учениця|розлучена|няня)\b', re.I)
MALE_ROLE = re.compile(
    r'\b(син|сини|зять|брат|онук|внук|батько|тесть|пасинок|племінник|швагер|шваґер|швагро|слуга|служник|вихованець|вдівець|удівець|'
    r'власник|наймач|піднаймач|квартирант|підорендар|неодружений|одружений|жандарм|вояк|учень|чоловік|дядько|свекор|дід|гість|'
    r'помічник|робітник|старий|мешканець|розлучений|полонений)\b', re.I)
MALE_NAMES = set('Микола Ілля Олекса Сава Кузьма Лука Шийо Яша Беля Бейла Бела Дюла Геза Нікіта Микита Хома Фома Міша Саша Іва Гаврила '
                 'Данило Михайло Дмитро Метро Петро Павло Марко Панько Гнат Єне Імре Феррі Карой Дежо Шані Лайчі Бені Мойше Муні Іцко '
                 'Лейба Єгуда Юда Єжі Андраш Ференц Йошка Пішта Янчі Міклоші Шандор Ерне Отто Гуго Бруно Лео Арнольд Мошко Гершко '
                 'Василько Івасько Йосько Янко Юрко Федько Іванко Гриша Коломан'.split())
FEMALE_NAMES = set('Ержі Естер Рахель Перл Терез Ірен Еллен Марі Маргіт Едіт Ребека Рівке Лілі Манці Ержебет Етель Етел Естір Гінде '
                   'Гітель Фрімет Рухель Рахіль Мінді Шарі Пепі Юліш Мальві Елізабет Аннус Ельжбет Рейзель Фейге Фейґе Блюме Бруне Хае '
                   'Ганні Берті Розі Резі Лотте Ельзе Еммі Еті Песель Ідель Фані Фанні Олі Іді Аґнеш Агнеш Юдіт Рут Любов'.split())
# Хто починає в аркуші нову родину: від нього наступні рядки без прізвища успадковують «родину»
HEAD = re.compile(r'голова|власни|наймач|піднайм|підоренд|найман|квартирант|служ|слуг|мешкан|вояк|жандарм|гість|гостя|учень|робітник|нічліжник')
NATIONS = ['руська', 'єврейська', 'угорська', 'чеська', 'німецька', 'румунська', 'словацька', 'польська', 'італійська']


def split_top(s):
    """Ділить за комами, що стоять поза дужками."""
    out, depth, cur = [], 0, ''
    for ch in s:
        depth += (ch == '(') - (ch == ')')
        if ch == ',' and depth <= 0:
            out.append(cur.strip())
            cur = ''
        else:
            cur += ch
    return [*out, cur.strip()]


def sex_of(role, first):
    if first in MALE_NAMES:
        return 'ч'
    if first in FEMALE_NAMES:
        return 'ж'
    # «дружина Василя», «син Анни»: вирішує перше слово ролі, що про щось каже
    f, m = FEMALE_ROLE.search(role), MALE_ROLE.search(role)
    if f or m:
        return 'ж' if f and (not m or f.start() < m.start()) else 'ч'
    if not re.fullmatch(r"[А-ЯІЇЄҐ][а-яіїєґ'’ʼ-]+", first):
        return ''
    if first[-1] in 'ая':
        return 'ж'
    return 'ч' if first[-1] not in 'еєиіїоую' else ''


def person(text, nation):
    parts = split_top(text)
    name, rest = parts[0], parts[1:]
    date = ''
    if rest and re.search(r'\d|рік|дат|вік', rest[-1]):
        date = rest.pop()
    if rest and re.fullmatch(r'[IVX]+|\d+ років|[а-яіїє]+\.?', rest[-1]) and date and 'нечітк' in date:
        date = f'{rest.pop()}, {date}'
    roles = [p for p in re.findall(r'\(([^()]*)\)', name) if FEMALE_ROLE.search(p) or MALE_ROLE.search(p) or 'голова' in p or 'дитина' in p]
    for r in roles:
        name = name.replace(f'({r})', '')
    role = ', '.join(dict.fromkeys([*roles, *rest]))
    name = re.sub(r'\s+', ' ', name).strip()
    m = re.search(r'\b1[789]\d\d\b', date)
    words = name.split()
    first = words[0] if words else ''
    out = {'n': name, 'r': role, 'd': date, 'y': int(m[0]) if m else 0, 's': sex_of(role, first)}
    if nation:
        out['e'] = nation
    return out


def surname(name):
    words = [w for w in re.sub(r'\([^()]*\)', '', name).split()[1:] if w[:1].isupper()]
    return ' '.join(words)


def add_families(people, owner):
    """Рядкам без прізвища («Панько (син)») додає f – ім'я голови родини, записаного вище."""
    head = owner
    for i, p in enumerate(people):
        own = surname(p['n'])
        if own and (i == 0 or HEAD.search(p['r'])):
            head = re.sub(r'\s*\(\?\)', '', p['n'])
        elif not own and head:
            p['f'] = head
    return people


def build():
    src = json.loads((SRC / 'budynky.json').read_text('utf-8'))
    fams = {}
    for f in ('fam-m.json', 'fam-v.json'):
        fams.update(json.loads((SRC / f).read_text('utf-8')))
    houses = []
    for no, old, orig, owner, count, note, district, vol, pg, surname_ in src['rows']:
        num = int(re.match(r'\d*', no)[0] or 0)
        place = 'ВБ' if district < 9 else 'МБ' if district == 9 or num < 969 else 'НС'
        h = {'no': no, 'num': num, 'old': old, 'orig': orig, 'owner': owner, 'count': count, 'note': note, 'd': district,
             'place': place, 'v': vol, 'pg': pg, 'sur': surname_}
        if fam := fams.pop(no, None):
            nations = fam.get('n') or [''] * len(fam['m'])
            h['fam'] = {'v': fam['v'], 'pg': fam['p'], 'note': fam['note'],
                        'm': add_families([person(t, n) for t, n in zip(fam['m'], nations, strict=True)], owner if surname_ else '')}
            sheet_old = fam.get('o', '')
            if sheet_old and sheet_old != old:
                h['fam']['old'] = sheet_old
        houses.append(h)
    assert not fams, f'аркуші без будинку: {list(fams)}'
    OUT.write_text(json.dumps({'houses': houses, 'nations': NATIONS}, ensure_ascii=False, separators=(',', ':')), 'utf-8')
    return houses


if __name__ == '__main__':
    hs = build()
    ps = [p for h in hs for p in h.get('fam', {}).get('m', [])]
    print(f'{len(hs)} записів, {len(ps)} мешканців, без року {sum(not p["y"] for p in ps)}, без статі {sum(not p["s"] for p in ps)}')
