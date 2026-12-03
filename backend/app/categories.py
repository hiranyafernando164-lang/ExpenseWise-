"""Categories and the built-in training phrases for the category classifier."""
EXPENSE_CATEGORIES = ["Groceries", "Dining", "Transport", "Bills & Utilities", "Rent", "Shopping", "Entertainment", "Health", "Education", "Travel", "Other"]
CATEGORIES = EXPENSE_CATEGORIES + ["Income"]

PHRASES = {
    "Groceries": ["supermarket", "grocery store", "fresh market", "tesco", "aldi", "lidl", "walmart", "kroger", "costco", "woolworths", "whole foods",
                  "carrefour", "sainsburys", "asda", "trader joes", "food city", "mini mart", "fruit and vegetables", "butcher shop", "bakery", "farmers market", "convenience store"],
    "Dining": ["restaurant", "cafe", "coffee shop", "starbucks", "mcdonalds", "kfc", "burger king", "subway sandwiches", "dominos pizza", "pizza hut", "pret a manger",
               "nandos", "sushi bar", "thai kitchen", "bistro", "takeaway", "uber eats", "doordash", "deliveroo", "grubhub", "food delivery", "bar and grill", "diner",
               "ice cream parlour", "bubble tea", "fine dining", "steakhouse", "noodle house", "brunch spot"],
    "Transport": ["uber trip", "lyft ride", "taxi", "bus fare", "metro card", "train ticket", "railway", "petrol station", "fuel", "shell", "bp", "chevron",
                  "parking", "toll road", "car wash", "bike rental", "public transport", "travel card", "ride share", "car service", "gas station", "ev charging"],
    "Bills & Utilities": ["electricity bill", "water bill", "gas bill", "internet provider", "broadband", "mobile plan", "phone bill", "vodafone", "verizon", "at&t",
                          "council tax", "insurance premium", "car insurance", "health insurance", "utility company", "energy supplier", "waste collection", "tv licence", "sim top up"],
    "Rent": ["rent payment", "monthly rent", "landlord", "apartment rent", "housing rent", "lease payment", "property management", "room rental", "mortgage payment", "rent transfer"],
    "Shopping": ["amazon", "ebay", "zara", "h&m", "uniqlo", "nike", "adidas", "ikea", "target", "best buy", "apple store", "electronics store", "clothing store",
                 "shoe shop", "department store", "online order", "aliexpress", "shein", "furniture shop", "home decor", "gadget shop", "shopping mall", "jewellery"],
    "Entertainment": ["netflix", "spotify", "disney plus", "youtube premium", "hbo max", "cinema", "movie tickets", "steam games", "playstation store", "xbox", "concert tickets",
                      "theatre", "bowling", "nightclub", "amusement park", "gaming subscription", "apple music", "twitch", "comedy club"],
    "Health": ["pharmacy", "chemist", "doctor", "dentist", "clinic", "hospital", "optician", "physiotherapy", "gym membership", "fitness club", "yoga studio",
               "medical center", "prescription", "vitamins", "health supplements", "boots pharmacy", "cvs pharmacy", "dr smith"],
    "Education": ["tuition fee", "university", "udemy", "coursera", "textbooks", "online course", "school fees", "college", "exam fee", "stationery", "language class",
                  "workshop", "edx", "bootcamp", "certification exam", "bookshop"],
    "Travel": ["airline", "flight ticket", "booking.com", "airbnb", "hotel", "hostel", "emirates", "ryanair", "easyjet", "expedia", "tour operator", "visa fee",
               "travel agency", "car rental", "resort", "cruise", "luggage", "airport"],
    "Income": ["salary", "monthly salary", "payroll", "freelance payment", "client payment", "invoice paid", "dividend", "interest payment", "refund", "bonus",
               "tax refund", "scholarship", "allowance", "stipend", "cashback", "wages"],
    "Other": ["atm withdrawal", "cash withdrawal", "bank fee", "transfer", "miscellaneous", "gift", "donation", "charity", "post office", "laundry", "haircut", "unknown payment"],
}
import random as _random

_r = _random.Random(3)


def _word():
    return "".join(_r.choice("bcdfghjklmnpqrstvwxyz") + _r.choice("aeiouxzkq") for _ in range(_r.randint(2, 4)))


# Meaningless names teach the model that unfamiliar merchants belong in "Other".
PHRASES["Other"] += [f"{_word()} {_word()}" for _ in range(40)] + [f"{_word()} ltd" for _ in range(12)] + [f"{_word()} inc" for _ in range(8)]
TEMPLATES = ["{p}", "pos purchase {p}", "{p} store 482", "card payment {p}", "{p} online", "payment to {p}", "{p} ref 99120", "{p} monthly"]


def training_data() -> list[tuple[str, str]]:
    return [(t.format(p=p), cat) for cat, ps in PHRASES.items() for p in ps for t in TEMPLATES]
