"""Says how far a long drawing is, from what is finished and nothing else (acts.sh, rooms.sh, moods.sh pipe their list of finished looks through it).
The first pieces say little: on 26/12/2026 the owner was told "70 minutes" after four of 145, the pace of 52 says 52. So no time is told before an eighth is done; the pace is that of the
pieces so far without the first batch.   ... | pace.py <how many> [how many at once]     Prove it: pace.py --self-test"""
import sys, time

def tell(done, many, batch, clock):
    """done: when each finished piece was ready. The hour the last one will be ready, or None: too early to say."""
    n = len(done)
    if n < max(many / 8, batch * 3): return None
    return clock + (many - n) * (done[-1] - done[batch - 1]) / (n - batch)

if sys.argv[1] == '--self-test':
    # that run: seconds after its start at which each of its first 52 looks was ready
    real = [70, 80, 92, 92, 152, 172, 183, 209, 240, 256, 279, 283, 320, 332, 354, 356, 411, 415, 426, 457, 490, 505, 511, 521, 558, 576, 583, 589, 627, 638, 644, 691, 703, 711, 737, 788, 796, 799, 808, 867, 871, 894, 906, 939, 942, 971, 992, 1032, 1044, 1045, 1065, 1119]
    whole = real[-1] * 145 / len(real); early = real[3] / 4 * 145
    told = [(n, tell(real[:n], 145, 4, real[n - 1])) for n in range(1, len(real) + 1)]; said = [(n, t) for n, t in told if t]
    worst = max(abs(t - whole) / whole for _, t in said)
    print(f'from 4 looks: {early / 60:.0f} min, really {whole / 60:.0f}; pace.py speaks from look {said[0][0]}, at most {worst:.0%} off'); sys.exit(not (told[3][1] is None and worst < .25))
many, batch, done = int(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 4, []
for l in sys.stdin:
    done.append(time.time()); end = tell(done, many, batch, done[-1])
    print(f"{l.strip()}  {len(done)}/{many}, " + (f"all done about {time.strftime('%H:%M', time.localtime(end))}" if end else 'too early to say when'), flush=True)
