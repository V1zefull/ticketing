namespace ticketing.Domain.Entities;

public sealed record SeatHold(
    Guid HoldId,
    string FlightId,
    string SeatNumber,
    string UserId,
    DateTimeOffset ExpiresAt
);
