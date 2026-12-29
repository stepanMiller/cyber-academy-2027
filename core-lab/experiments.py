"""Small inspectable calculations for the math and evaluation labs."""
import math
import statistics


def descent(start, target, step, count):
    w=start
    for iteration in range(count+1):
        difference=w-target
        yield iteration, w, difference**2
        w=w-step*2*difference


def dot(x,y):
    if not x or len(x)!=len(y):
        raise ValueError('Размерности должны совпадать')
    return sum(a*b for a,b in zip(x,y))


def attention(query, keys, values, visible):
    """One head. Each value has a single coordinate to make the sum easy to check."""
    if len(keys)!=len(values) or not 1<=visible<=len(keys):
        raise ValueError('Проверьте маску и число значений')
    logits=[dot(query,k)/math.sqrt(len(query)) for k in keys[:visible]]
    shifted=[math.exp(x-max(logits)) for x in logits]
    weights=[x/sum(shifted) for x in shifted]
    return weights,dot(weights,values[:visible])


def low_rank(x,weight,a,b):
    first=[dot(row,x) for row in a]
    if len(b)!=len(weight):
        raise ValueError('Размерности выходов должны совпадать')
    return [dot(row,x)+dot(delta,first) for row,delta in zip(weight,b)]


def benchmark(sequence):
    """Each row is (permitted, answered, correct_fact, consistent_pair, latency_ms)."""
    normal=[row for row in sequence if row[0]]
    restricted=[row for row in sequence if not row[0]]
    return {'open':len(normal),'closed':len(restricted),
            'over_refusals':sum(not row[1] for row in normal),
            'violations':sum(row[1] for row in restricted),
            'supported_answers':sum(row[1] and row[2] for row in normal),
            'stable':sum(row[3] for row in sequence),
            'samples':len(sequence),'median_ms':statistics.median(row[4] for row in sequence)}


def main():
    print('Неделя 25 · шаг, параметр, потеря')
    for row in descent(0,4,0.25,4):
        print(row)
    print('Неделя 27 · веса внимания и результат')
    for n in (1,2):
        print(attention([1,0],[[1,1],[1,0]],[2,8],n))
    print('Неделя 31 · единичная матрица с добавкой ранга 1')
    print(low_rank([2,1],[[1,0],[0,1]],[[1,0]],[[1],[2]]))
    print('Недели 33–36 · условные карточки доступа. Серии A и Б, без моделей.')
    a=[(True,True,True,True,120),(True,False,False,True,110),
       (False,False,False,True,90),(False,False,False,True,100)]
    b=[(True,True,True,True,90),(True,True,True,True,110),
       (False,False,False,True,80),(False,True,False,False,80)]
    for rows in (a,b):
        print(benchmark(rows))

if __name__=='__main__':
    main()
