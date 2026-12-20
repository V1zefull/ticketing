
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
        Assert.Equal("flt-123", hold.FlightId);
        Assert.Equal("1A", hold.SeatNumber);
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
}