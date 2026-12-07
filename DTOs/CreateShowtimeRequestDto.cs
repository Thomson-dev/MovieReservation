namespace MovieReservation.DTOs;

using System.ComponentModel.DataAnnotations;

public class CreateShowtimeRequestDto
{
    [Required]
    public Guid MovieId { get; set; }

    [Required]
    public Guid AuditoriumId { get; set; }

    [Required]
    public DateTime StartTime { get; set; }

    [Range(typeof(decimal), "0", "1000000")]
    public decimal BasePrice { get; set; }
}