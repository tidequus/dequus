
class Passenger:

    def __init__(
        self,
        passenger_id: int,
        survived: int,
        pclass: int,
        name: str,
        gender: str,
        age: float | None,
        sib_sp: int,
        parch: int,
        ticket: str,
        fare: float,
        cabin: str | None,
        embarked: str | None,
    ):
        self.passenger_id = passenger_id
        self.survived = survived
        self.pclass = pclass
        self.name = name
        self.gender = gender
        self.age = age
        self.sib_sp = sib_sp
        self.parch = parch
        self.ticket = ticket
        self.fare = fare
        self.cabin = cabin
        self.embarked = embarked
