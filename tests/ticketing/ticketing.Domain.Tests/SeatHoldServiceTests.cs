
using Microsoft.Extensions.Time.Testing;
using ticketing.Domain.Entities;
using ticketing.Domain.Services;

namespace ticketing.Domain.Tests;

public class SeatHoldServiceTests
{
    [Fact]
    public void TryHold_WhenSeatIsAvailable_HoldsItForTenMinutes()
    {
        // Arrange
        var now = new DateTimeOffset(2026, 12, 11, 12, 0, 0, TimeSpan.Zero);
        var clock = new FakeTimeProvider(now);
        var service = new SeatHoldService(clock);

        // Act
        var firstHold = service.TryHold("flt-123", "1A", "user-1");

        // Assert
        var hold = Assert.IsType<SeatHold>(firstHold);
        Assert.NotEqual(Guid.Empty, hold.HoldId);
        Assert.Equal("flt-123", hold.Seat.FlightId);
        Assert.Equal("1A", hold.Seat.SeatNumber);
        Assert.Equal("user-1", hold.UserId);
        Assert.Equal(now.AddMinutes(10), hold.ExpiresAt);

    }

    [Fact]
    public void TryHold_WhenSeatIsHeldByAnotherUser_ReturnsNull()
    {
        var now = new DateTimeOffset(2026, 12, 11, 12, 0, 0, TimeSpan.Zero);
        var clock = new FakeTimeProvider(now);
        var service = new SeatHoldService(clock);

        var firstHold = service.TryHold("flt-123", "1A", "user-1");
        var secondHold = service.TryHold("flt-123", "1A", "user-2");

        Assert.NotNull(firstHold);
        Assert.Null(secondHold);
    }


    [Fact]
    public void TryHold_WhenOwnerSelectsSameSeatAgain_PreservesHoldAndExpiry()
    {
        var clock = new FakeTimeProvider();
        var service = new SeatHoldService(clock);
        var original = Assert.IsType<SeatHold>(service.TryHold(new Seat("flt-123", "1A"), "user-1"));

        clock.Advance(TimeSpan.FromMinutes(5));
        var repeated = service.TryHold(new Seat("flt-123", "1A"), "user-1");

        Assert.Equal(original, repeated);
    }

    [Fact]
    public void TryHold_WhenSeatNumbersMatchOnDifferentFlights_HoldsBoth()
    {
        var service = new SeatHoldService(new FakeTimeProvider());

        var first = Assert.IsType<SeatHold>(service.TryHold("flt-123", "1A", "user-1"));
        var second = Assert.IsType<SeatHold>(service.TryHold("flt-456", "1A", "user-2"));

        Assert.NotEqual(first.HoldId, second.HoldId);
        Assert.Null(service.TryHold(first.Seat, "user-2"));
        Assert.Null(service.TryHold(second.Seat, "user-1"));
    }

    [Fact]
    public void TryHold_AtExpiry_AllowsAnotherUserToHoldSameSeat()
    {
        var clock = new FakeTimeProvider();
        var service = new SeatHoldService(clock);
        var original = Assert.IsType<SeatHold>(service.TryHold("flt-123", "1A", "user-1"));

        clock.SetUtcNow(original.ExpiresAt);
        var next = Assert.IsType<SeatHold>(service.TryHold(original.Seat, "user-2"));

        Assert.NotEqual(original.HoldId, next.HoldId);
        Assert.Equal("user-2", next.UserId);
        Assert.Equal(original.ExpiresAt.AddMinutes(10), next.ExpiresAt);
    }
}
