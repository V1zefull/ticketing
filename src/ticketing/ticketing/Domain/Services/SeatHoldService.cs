using ticketing.Domain.Entities;

namespace ticketing.Domain.Services;

public sealed class SeatHoldService(TimeProvider clock)
{
    private static readonly TimeSpan HoldDuration = TimeSpan.FromMinutes(10);

    private readonly object _gate = new();

    private readonly Dictionary<Seat, SeatHold> _holds = new();

    public SeatHold? TryHold(string flightId, string seatNumber, string userId) =>
        TryHold(new Seat(flightId, seatNumber), userId);

    public SeatHold? TryHold(Seat seat, string userId)
    {
        lock (_gate)
        {
            var now = clock.GetUtcNow();

            if (_holds.TryGetValue(seat, out var existingHold) && existingHold.ExpiresAt > now)
            {
                return existingHold.UserId == userId ? existingHold : null;
            }

            var hold = new SeatHold(
                Guid.NewGuid(),
                seat,
                userId,
                now.Add(HoldDuration)
            );

            _holds[seat] = hold;
            return hold;
        }
    }
}
