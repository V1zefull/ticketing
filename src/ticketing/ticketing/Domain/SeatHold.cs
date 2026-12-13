namespace ticketing.Domain;

public sealed record SeatHold(
    Guid HoldId,
    string FlightId,
    string SeatNumber,
    string UserId,
    DateTimeOffset ExpiresAt
);
