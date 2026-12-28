namespace ticketing.Domain.Entities;

public sealed record SeatHold(
    Guid HoldId,
    Seat Seat,
    string UserId,
    DateTimeOffset ExpiresAt
);
