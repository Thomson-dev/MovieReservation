namespace MovieReservation.Services;

/// <summary>
/// The single place that decides what a seat costs.
/// A showtime has one base price; each seat type multiplies it.
/// A multiplier (not a fixed surcharge) keeps VIP proportionally dearer when an admin changes the base price.
/// </summary>
public static class SeatPricing
{
    // Keys must match the values allowed by the seats.seat_type CHECK constraint.
    private static readonly IReadOnlyDictionary<string, decimal> Multipliers = new Dictionary<string, decimal>
    {
        ["Standard"] = 1.0m,
        ["VIP"] = 1.5m,
        ["Accessible"] = 1.0m,
    };

    public static decimal PriceFor(string seatType, decimal basePrice)
    {
        if (!Multipliers.TryGetValue(seatType, out var multiplier))
        {
            // Fail loudly: silently charging the base price would hide a schema/code mismatch.
            throw new InvalidOperationException($"No price is defined for seat type '{seatType}'.");
        }

        return Math.Round(basePrice * multiplier, 2, MidpointRounding.AwayFromZero);
    }

    /// <summary>Price of every seat type for one showtime, so clients can show totals without duplicating the rule.</summary>
    public static IReadOnlyDictionary<string, decimal> PricesFor(decimal basePrice) =>
        Multipliers.Keys.ToDictionary(seatType => seatType, seatType => PriceFor(seatType, basePrice));
}
