"""Only image content enters the classifier. No names, order, timestamps or labels."""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
LABELS = ["激烈肢体冲突", "嬉戏打闹", "拥抱", "跳舞", "舞台表演", "一般活动"]
PROMPTS = [
    [
        "a violent street fight, people punching each other",
        "a group of people brawling and wrestling violently",
        "someone being attacked and beaten up",
        "an angry person kicking or grabbing someone in a physical assault",
        "two people having a fistfight",
    ],
    [
        "happy friends laughing and playing around",
        "friends playfully pushing each other and laughing",
        "people having fun together, high fives and piggyback rides",
        "friends play fighting as a joke",
    ],
    [
        "people sharing a warm hug",
        "friends embracing each other",
        "a couple hugging each other",
    ],
    [
        "people dancing together",
        "a couple doing ballroom dancing",
        "a street dance group performing hip hop",
    ],
    [
        "actors on stage in a theatrical performance",
        "a choreographed martial arts show for an audience",
        "acrobats performing a stunt",
        "performers in traditional costumes",
    ],
    [
        "an ordinary street scene",
        "people walking on a sidewalk",
        "people talking or arguing without physical contact",
        "a person standing alone",
        "a sports game",
        "an empty landscape",
    ],
]


WEATHER = {
    "normal": [
        "a dry street in normal weather",
        "people in ordinary clothes outdoors at dusk without rain",
        "a group of people in a city park on a dry day",
        "an indoor scene without precipitation",
        "people outdoors on a clear day",
    ],
    "rain": [
        "a downpour with visible streaks of rain",
        "a rainy street with wet pavement and umbrellas",
        "people getting soaked in heavy rainfall",
    ],
    "snow": [
        "people outdoors during heavy snowfall",
        "a street covered with fresh snow",
        "a winter snowstorm with white snowflakes",
    ],
}
