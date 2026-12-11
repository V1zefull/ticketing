namespace ticketing.Domain;

public sealed class SeatHoldService(TimeProvider clock)
{

    private readonly object _gate = new();
    
    private readonly Dictionary<(string FlightId, string SeatNumber), SeatHold> _holds = new();
    
    public SeatHold? TryHold(string flightId, string seatNumber, string userId)
    {
        lock (_gate)
        {
            var key = (flightId, seatNumber);
            var now = clock.GetUtcNow();

            if (_holds.TryGetValue(key, out var exiting) && exiting.ExpiresAt > now)
            {
                return exiting.UserId == userId ? exiting : null;
            }

            var hold = new SeatHold(
                Guid.NewGuid(),
                flightId,
                seatNumber,
                userId,
                now.AddMinutes(10)
            );
            
            _holds[key] = hold;
            return hold;
        }
    }
}