using ticketing.Domain.Entities;

namespace ticketing.Domain.Services;

public sealed class SeatHoldService(TimeProvider clock)
{
    private static readonly TimeSpan HoldDuration = TimeSpan.FromMinutes(10);

    private readonly object _gate = new();
    
    private readonly Dictionary<(string FlightId, string SeatNumber), SeatHold> _holds = new();
    
    public SeatHold? TryHold(string flightId, string seatNumber, string userId)
    {
        lock (_gate)
        {
            var key = (flightId, seatNumber);
            var now = clock.GetUtcNow();

            if (_holds.TryGetValue(key, out var existingHold) && existingHold.ExpiresAt > now)
            {
                return existingHold.UserId == userId ? existingHold : null;
            }

            var hold = new SeatHold(
                Guid.NewGuid(),
                flightId,
                seatNumber,
                userId,
                now.Add(HoldDuration)
            );
            
            _holds[key] = hold;
            return hold;
        }
    }
}
