namespace MovieReservation.DTOs;

public class CreateAuditoriumRequestDto
{
    public required string Name { get; set; }
    public int TotalRows { get; set; }
    public int SeatsPerRow { get; set; }
    public int VipRows { get; set; } = 0;
}