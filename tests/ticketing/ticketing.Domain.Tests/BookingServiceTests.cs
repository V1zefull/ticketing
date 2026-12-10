
using Microsoft.Extensions.Time.Testing;

namespace ticketing.Domain.Tests;

public class BookingServiceTests
{
    [Fact]
    public void Hold_WhenTicketIsAvailable_ReservesItForTenMinutes()
    {
        // Arrange
        var now = new DateTimeOffset(2026, 12, 10, 07, 00, 00, TimeSpan.Zero); //  дата время которое считатется в тесте за now
        var clock = new FakeTimeProvider(now); // фейковое время для теста
        string seatNumber = "1A"; // Номер места
        var expected = new BookingResult(
            seatNumber,
            now.AddMinutes(10),
            "Место забронировано на 10 минут"); // объект для сравнения с результатом
        
        // Act
        BookingResult reserve = BookingService.Reserve(seatNumber, clock); // вызываемый метод бронирования места
        
        // Assert
        Assert.Equal(expected, reserve); // результат

    }
}