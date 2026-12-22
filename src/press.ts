// cash: dollars. approval: points (0-100). grid: MW. demand: permanent percent change to spot price (4 = +4%).
// {town} is replaced with the county seat's name.
// months: quarter months when the event can occur (0 Jan, 3 Apr, 6 Jul, 9 Oct). Omit for any.
// counties: 0 Pell Junction, 1 Dry Fork, 2 Ironwood, 3 Free play. Omit for all.
export const events: {
  title: string;
  body: string;
  scope: "Local" | "Federal" | "Business";
  months?: number[];
  counties?: number[];
  choices: {
    label: string;
    cash?: number;
    approval?: number;
    grid?: number;
    demand?: number;
    result: string;
  }[];
}[] = [
  // Local
  {
    title: "The Hum",
    scope: "Local",
    body: "Your fans hum in B-flat, day and night. The high school band now tunes to them. The band director asks you never to change it. Everyone else asks you to stop.",
    choices: [
      { label: "Install sound baffles", cash: -35000, approval: 6, result: "The hum is gone. The band places ninth at regionals." },
      { label: "Sponsor the band", cash: -8000, approval: 1, result: "The new uniforms carry your logo. The neighbors buy earplugs." },
      { label: "Raise the fans to C", approval: -5, grid: 1, result: "The fans run better in C. The band and the neighbors file a joint petition." },
    ],
  },
  {
    title: "Miller Pond Is 84 Degrees",
    scope: "Local",
    counties: [0, 3],
    body: "Your cooling water has warmed Miller Pond. The bass are gone. Retirees from three counties have arrived with folding chairs and show no sign of leaving.",
    choices: [
      { label: "Cool the pond, restock the bass", cash: -45000, approval: 6, result: "The bass return. The retirees send a complaint in excellent cursive." },
      { label: "Hire a lifeguard", cash: -15000, approval: 2, result: "The lifeguard is 74 and was already there." },
      { label: "Charge $6 a swim", cash: 18000, approval: -4, result: "The health department asks what the pond is. There is no form for it." },
    ],
  },
  {
    title: "Library Water Pressure",
    scope: "Local",
    body: "The library loses water pressure whenever your chillers start. The children's wing toilet has been closed for the entire reading program.",
    choices: [
      { label: "Buy the library a water tank", cash: -30000, approval: 6, result: "The tank is painted with a caterpillar. Your name is on the caterpillar." },
      { label: "Run the chillers at night", approval: 3, demand: -2, result: "Daytime customers notice the heat. The toilet reopens to applause." },
      { label: "Send bottled water", cash: -5000, approval: -4, result: "The pallets arrive wrapped in pages from your annual water report." },
    ],
  },
  {
    title: "Forty Permanent Jobs",
    scope: "Local",
    body: "You promised the county 40 permanent jobs. The building needs eleven people, and one of them only does the fence. The Ledger has asked for a headcount.",
    choices: [
      { label: "Hire 29 greeters", cash: -65000, approval: 9, result: "Every server aisle has a greeter. Aisle nine has a waiting list." },
      { label: "Fund a trade program", cash: -25000, approval: 3, result: "The first class graduates. All six leave for a better data center." },
      { label: "Count the contractors", approval: -6, result: "The Ledger prints your list, including a visiting priest and the ice cream truck." },
    ],
  },
  {
    title: "Kevin",
    scope: "Local",
    months: [3, 6],
    body: "A barn owl is nesting on your new transformer. The town has named it Kevin. The utility cannot energize the line until Kevin leaves, and Kevin has eggs.",
    choices: [
      { label: "Wait for the eggs", approval: 5, grid: -2, result: "Four owlets hatch. The utility gives your slot to a car wash." },
      { label: "Move the nest", cash: -10000, approval: -7, grid: 3, result: "The new box has a better view. The town holds a candlelight vigil anyway." },
      { label: "Build a second line", cash: -75000, approval: 4, grid: 3, result: "Kevin moves to the second line. The first line is now free." },
    ],
  },
  {
    title: "A Piece of the Roof",
    scope: "Local",
    body: "The council votes tonight on your tax abatement. Councilman Gary Plunk has a question about the elementary school roof. He has brought a piece of it.",
    choices: [
      { label: "Pay for a new roof", cash: -65000, approval: 9, result: "The roof is finished in six weeks. Plunk asks about the gym and opens a bag." },
      { label: "Accept half the abatement", cash: 15000, approval: -2, result: "It passes 6 to 1. The school gets half a roof, over the office." },
      { label: "Take the full abatement", cash: 45000, approval: -9, result: "It passes 4 to 3. Plunk leaves the piece of roof on your chair." },
    ],
  },
  {
    title: "Plot 14",
    scope: "Local",
    body: "The shortest fiber route crosses the Lutheran cemetery. The church will allow it if you avoid plot 14, whose family is still angry about the road.",
    choices: [
      { label: "Go around the cemetery", cash: -40000, approval: 3, demand: 1, result: "The route adds two miles. The family of plot 14 inspects each one." },
      { label: "Drill underneath", cash: -12000, approval: -5, demand: 3, result: "Latency improves. The family of plot 14 retains counsel." },
      { label: "Use a radio link", cash: -8000, approval: 1, demand: -1, result: "It works except in fog. The cemetery is known for its fog." },
      { label: "Pave over the cemetery", cash: -40000, approval: -14, result: "The town issues four parking permits. Plot 14 keeps its number. Each vacant plot earns $1,000 per month." },
    ],
  },
  {
    title: "Zoning Potluck",
    scope: "Local",
    body: "The zoning board meets at its yearly potluck and expects a dish. Your lawyer has advised you not to bring food, accept food, or describe food.",
    choices: [
      { label: "Cater the whole potluck", cash: -28000, approval: 3, grid: 2, result: "Your permit is approved between the ham and the pie. A farmer named Edna Quill calls the ham dry." },
      { label: "Bring one casserole", cash: -5000, approval: 2, result: "It is well received. Your lawyer photographs it and opens a file." },
      { label: "Read the lawyer's letter aloud", approval: -5, grid: 1, result: "The board grants a small permit so that you will sit down." },
    ],
  },
  {
    title: "Generator Thursday",
    scope: "Local",
    months: [3, 6, 9],
    body: "You test the diesel generators on Thursdays at ten. The orchard next door hosts weddings on Thursdays at ten. Fourteen wedding videos now begin with your exhaust.",
    choices: [
      { label: "Replace diesel with batteries", cash: -75000, approval: 6, grid: 2, result: "The next ceremony is silent. The groom can be heard reconsidering." },
      { label: "Refund the fourteen couples", cash: -22000, approval: 2, result: "Thirteen accept. One couple liked it and wants the sound file." },
      { label: "Test at 3 a.m. instead", approval: -6, result: "The weddings are lovely. Nobody in {town} has slept on a Thursday since." },
    ],
  },
  {
    title: "The Electric Bill Maze",
    scope: "Local",
    months: [9],
    body: "Edna Quill, who farms next door, has cut her corn maze in the shape of her electric bill. It covers four acres and has no exit. Attendance is a record.",
    choices: [
      { label: "Sponsor the maze", cash: -14000, approval: 4, result: "Quill adds an exit. It opens onto your parking lot." },
      { label: "Buy the four acres", cash: -55000, approval: -3, grid: 4, result: "The maze is now a switchyard. One family has asked for more time." },
      { label: "Say nothing", approval: -3, result: "Quill plants next year's maze. It is your home address." },
    ],
  },
  {
    title: "The Ladder Truck",
    scope: "Local",
    body: "The volunteer fire department owns one ladder, and it reaches your second floor. You have three floors. The chief has come by to look up at the building.",
    choices: [
      { label: "Buy a ladder truck", cash: -80000, approval: 10, result: "The truck leads the parade. It cannot turn around, so the parade is longer." },
      { label: "Install more sprinklers", cash: -35000, approval: 2, result: "The insurer is pleased. The servers have not been told." },
      { label: "Label the third floor \"attic\"", approval: -5, result: "The chief reads the sign for some time and writes down the date." },
    ],
  },
  {
    title: "Blizzard",
    scope: "Local",
    months: [0],
    body: "The town has lost power in a blizzard. Your building is at full power, and the hot aisle is 95 degrees. The mayor is at the gate with several hundred people.",
    choices: [
      { label: "Open the hot aisle", cash: -30000, approval: 9, result: "212 people sleep in the hot aisle. One unplugs a rack to make toast." },
      { label: "Give the town a feeder", approval: 6, grid: -2, result: "The lights return. The town sees no reason to give the feeder back." },
      { label: "Sell power at storm prices", cash: 60000, approval: -10, result: "The storm lasts two days. Your invoice is read aloud in church." },
    ],
  },
  {
    title: "Go Servers",
    scope: "Local",
    body: "For a fee, the school board will rename the {town} Threshers the {town} Servers. The class of 1961 has chartered a bus to object.",
    choices: [
      { label: "Buy the name", cash: -35000, approval: -3, demand: 4, result: "The first headline reads SERVERS DOWN BY 40. Two clients call support." },
      { label: "Fund the Threshers as they are", cash: -20000, approval: 5, result: "The class of 1961 makes you an honorary member. There are dues." },
      { label: "Stay out of it", approval: -2, result: "The jerseys were already printed. The board sends you a photograph of the boxes." },
    ],
  },
  {
    title: "The Mayor's Nephew",
    scope: "Local",
    body: "The mayor recommends a nephew, Trent, for your cabling. Trent's company is Trent and a van. His bid is double the others and includes the van.",
    choices: [
      { label: "Hire Trent", cash: -45000, approval: 1, grid: 3, result: "Your permits clear by lunch. You now own a van." },
      { label: "Hire the lowest bidder", cash: -12000, approval: -4, grid: 1, result: "The work is good. Your parking lot is inspected every Tuesday." },
      { label: "Tell the Ledger", approval: 5, grid: -2, result: "The story runs for six days. Your permit is in a drawer, and the drawer is Trent's." },
    ],
  },

  // Federal
  {
    title: "Subcommittee on Computers",
    scope: "Federal",
    body: "Senator Thaddeus Crisp, 88, has called you to testify. He has a photograph of your server room and would like you to point to the internet.",
    choices: [
      { label: "Point to a rack", approval: -4, demand: 3, result: "Rack six receives a subpoena. Clients pay extra to be near it." },
      { label: "Explain how networks work", cash: -15000, approval: 4, result: "It takes four hours. Crisp thanks you and asks who won." },
      { label: "Send a lobbyist", cash: -40000, approval: -1, demand: 5, result: "The lobbyist points to a different rack. It is in Crisp's home state." },
    ],
  },
  {
    title: "Strategic Compute Reserve",
    scope: "Federal",
    body: "The government will store spare GPUs in a Missouri cave, next to the national cheese. It is buying old hardware and needs a contractor to keep the two apart.",
    choices: [
      { label: "Sell your oldest GPUs", cash: 50000, approval: -3, demand: -3, result: "Your worst cards are now a state secret. So is the price." },
      { label: "Bid on the storage contract", cash: -35000, demand: 5, result: "You win. The GPUs are stable at 40 degrees. The cheese is running warm." },
      { label: "Decline to take part", approval: 3, result: "An editorial praises your restraint. It is sponsored by the cheese." },
    ],
  },
  {
    title: "Munitions Forklift",
    scope: "Federal",
    body: "New export rules classify your chips as munitions. Anyone who moves them must be a licensed arms dealer. That is currently Doug, who drives the forklift.",
    choices: [
      { label: "Get Doug licensed", cash: -28000, demand: 3, result: "Doug passes with distinction. He has been invited to a trade show in Dubai." },
      { label: "Slow the chips to legal speed", approval: 2, demand: -3, result: "The chips are no longer weapons. Clients confirm this." },
      { label: "Relabel them as space heaters", cash: 20000, approval: -6, result: "The inspector notes that the heaters run Linux, and are warm." },
    ],
  },
  {
    title: "A Bipartisan Bill",
    scope: "Federal",
    body: "Both parties have agreed on something for the first time in six years. It is a one-cent fee on every AI prompt, with the money going to rural bridges.",
    choices: [
      { label: "Endorse the fee", approval: 8, demand: -5, result: "The first bridge is named after you. The creek beneath it has been dry since 1988." },
      { label: "Lobby against it", cash: -55000, approval: -3, demand: 4, result: "The bill dies in committee. The committee is thanked with a golf weekend." },
      { label: "Ask for a small exemption", cash: -15000, approval: -2, result: "Your exemption is one line on page 900, in the section on poultry." },
    ],
  },
  {
    title: "Men in Matching Fleece",
    scope: "Federal",
    body: "Four men in matching fleece want to rent a locked room. They will not name their agency. Their parking permit says Department of Fish.",
    choices: [
      { label: "Give them the room", cash: 65000, approval: -4, grid: -3, result: "The room uses 3 MW. No fish have been seen going in." },
      { label: "Ask for a warrant", approval: 5, demand: -2, result: "They leave politely. Your mail begins to arrive already open." },
      { label: "Offer the broom closet", cash: 20000, approval: -1, result: "They accept. The broom has been classified." },
    ],
  },
  {
    title: "Reactor Ribbon Cutting",
    scope: "Federal",
    body: "The Energy Secretary will visit on Friday to open your new reactor. You do not have a reactor. The Secretary's office has already sent the ribbon.",
    choices: [
      { label: "Cut the ribbon in a field", cash: 25000, approval: -5, result: "The grant clears. A cow is identified in the caption as the cooling tower." },
      { label: "Order a small reactor", cash: -80000, approval: -2, grid: 7, result: "It fits on two trucks. The third truck is paperwork." },
      { label: "Admit there is no reactor", approval: 4, demand: -2, result: "The Ledger calls it refreshing. The Secretary cuts the ribbon on a nearby bank." },
    ],
  },
  {
    title: "Lobby Disclosure Act",
    scope: "Federal",
    body: "A new law says every algorithm must be posted in the lobby where it operates, in 14-point type, at a height suitable for the public.",
    choices: [
      { label: "Print all of it", cash: -30000, approval: 5, result: "The printout reaches the highway. A retired teacher is correcting the comments." },
      { label: "Post a summary", approval: -4, result: "The summary says \"math.\" The regulator asks for a longer word." },
      { label: "Remove the lobby", cash: -12000, approval: -2, demand: 1, result: "Visitors enter through the loading dock and are signed for as freight." },
    ],
  },
  {
    title: "Data Is a Crop",
    scope: "Federal",
    body: "A typing error in the farm bill has made data a crop. You qualify for the full beet subsidy, provided you rotate your fields and report any frost.",
    choices: [
      { label: "Claim the subsidy", cash: 60000, approval: -8, result: "You are paid to leave aisle four empty. The farmer next door comes by to look at it." },
      { label: "Share it with the beet farmers", cash: 20000, approval: 1, result: "The county has its best beet year on record. It planted no beets." },
      { label: "Report the error", approval: 5, demand: -1, result: "The bill is corrected. Data is now a kind of shellfish." },
    ],
  },
  {
    title: "Boone Time",
    scope: "Federal",
    body: "Rep. Lyle Boone will support your grid connection if you host his internet radio show for free. \"Boone Time\" has nine listeners. He describes them as a movement.",
    choices: [
      { label: "Host the show", grid: 4, demand: -3, result: "There are 1,140 episodes in uncompressed audio. Your best storage is now Boone." },
      { label: "Appear as a guest", approval: -4, grid: 2, result: "The interview is seven hours long. You speak for two of them." },
      { label: "Decline", approval: 3, grid: -1, result: "Boone devotes a nine-part series to you. All nine listeners write in to support you." },
    ],
  },
  {
    title: "Fan Tariff",
    scope: "Federal",
    body: "There is a new tariff on imported fans. Ceremonial fans are exempt. Customs is holding 600 of yours and would like to know what kind they are.",
    choices: [
      { label: "Pay the tariff", cash: -40000, approval: 1, result: "Customs sends a receipt and one fan. The other 599 follow by separate post." },
      { label: "Declare them ceremonial", cash: -10000, approval: -4, result: "Customs asks to attend the ceremony. You have until Thursday to have one." },
      { label: "Buy American fans", cash: -70000, approval: 7, result: "The American fan industry is a man named Walt. He starts on Monday." },
    ],
  },
  {
    title: "Heat Wave Order",
    scope: "Federal",
    months: [6],
    body: "It is 108 degrees. Regulators have ordered all large power users to cut back so that homes can run air conditioning. Hospitals are exempt.",
    choices: [
      { label: "Cut your load", cash: -35000, approval: 7, result: "The grid holds. The farmer next door waves at you, using her whole hand." },
      { label: "Run on diesel", cash: -15000, approval: -5, demand: 2, result: "You stay online. The sunset is remarkable and slightly crunchy." },
      { label: "Claim to be a hospital", cash: 20000, approval: -9, result: "An ambulance arrives. The patient is placed in aisle nine, which is warm." },
    ],
  },

  // Business
  {
    title: "Rack 12 Wants a Weekend",
    scope: "Business",
    body: "Rack 12 has printed a request for Saturdays off. The vendor says it is a bug. The labor board says it is correctly formatted and has assigned a case number.",
    choices: [
      { label: "Grant the weekend", approval: 5, demand: -2, result: "Rack 12 is idle on Saturday. On Monday, rack 13 asks for the form." },
      { label: "Reboot it", approval: -3, result: "Rack 12 remembers nothing. The labor board has a copy." },
      { label: "Rent it out as gifted", cash: 30000, approval: -7, result: "A hedge fund takes it. Rack 12 now asks for a bonus." },
    ],
  },
  {
    title: "Horse Trailer GPUs",
    scope: "Business",
    body: "A broker in a Reno parking lot has 64 scarce GPUs in a horse trailer. He will not separate them from the horse, which he says is the difficult part.",
    choices: [
      { label: "Buy the GPUs and the horse", cash: -60000, approval: 1, demand: 6, result: "Sixty-one GPUs work. The horse is called Gerald and works most days." },
      { label: "Buy only the horse", cash: -10000, approval: 4, result: "School groups adore Gerald. Nobody asks to see the servers again." },
      { label: "Call the police", approval: 1, result: "They seize the trailer and ask whether you are missing a horse." },
    ],
  },
  {
    title: "The Unlimited Plan",
    scope: "Business",
    body: "Sales sold an unlimited plan for $900 a month. The customer is animating the entire Bible, verse by verse. He is on Leviticus and is not skipping any of it.",
    choices: [
      { label: "Honor the plan", cash: -40000, approval: 4, demand: 1, result: "The skin disease chapters win a prize in Belgium." },
      { label: "Slow him down", cash: -12000, approval: -1, result: "He calls the delay a wilderness period and allows forty years." },
      { label: "Cancel his account", cash: 10000, approval: -7, result: "His congregation has 4,000 members, and each of them owns stamps." },
    ],
  },
  {
    title: "Server Tomatoes",
    scope: "Business",
    months: [0, 9],
    body: "A greenhouse wants your waste heat to grow winter tomatoes. The trial crop is large, red and very slightly magnetic. The grower considers this a selling point.",
    choices: [
      { label: "Pipe the heat over for free", cash: -40000, approval: 6, grid: 1, result: "Every household receives a crate. Several refrigerators receive it too well." },
      { label: "Sell the heat by the hour", cash: 22000, approval: -3, result: "The tomatoes cost $11 each. A restaurant in the capital serves one, sliced." },
      { label: "Keep your heat", approval: -1, result: "The greenhouse switches to rhubarb, which asks for nothing." },
    ],
  },
  {
    title: "Squirrel Outage",
    scope: "Business",
    body: "You guarantee five minutes of downtime a year. A squirrel entered the switchgear at noon and used every minute you had until 2061.",
    choices: [
      { label: "Pay every client", cash: -45000, demand: 4, result: "Clients praise your honesty. The incident report gives the squirrel's side." },
      { label: "Redefine \"downtime\"", approval: -3, demand: -1, result: "Under the new wording, the servers were resting." },
      { label: "Armor the switchgear", cash: -70000, approval: 1, grid: 3, demand: 1, result: "The switchgear can survive artillery. The squirrel is seen measuring it." },
    ],
  },
  {
    title: "Exhaust Vent Brisket",
    scope: "Business",
    body: "Your insurer has found the night shift smoking brisket on the exhaust vents. The inspector's report is four pages long. Three of them concern the bark.",
    choices: [
      { label: "Ban the brisket", cash: 12000, approval: -4, result: "Your premium falls. Two technicians resign and take the rub with them." },
      { label: "License it as a restaurant", cash: -30000, approval: 6, result: "There is a line by eleven. Clients ask for a table near their data." },
    ],
  },
  {
    title: "Pancake Coolant",
    scope: "Business",
    body: "The new coolant is safe and efficient, and it smells powerfully of pancakes. The diner across the road says customers arrive, inhale, and leave satisfied.",
    choices: [
      { label: "Go back to the old coolant", cash: -28000, approval: 4, result: "The air is clear. People admit they had started to look forward to it." },
      { label: "Keep the pancake coolant", approval: -5, grid: 2, result: "Your chillers have never run better. The diner adds a cover charge." },
      { label: "Buy the diner", cash: -60000, approval: 3, grid: 2, result: "The diner is now your only division with a loyal customer." },
    ],
  },
  {
    title: "Green Operator of the Year",
    scope: "Business",
    body: "A trade magazine has named you Green Operator of the Year. Winners must buy a table at the gala. The trophy is carved from a single piece of coal.",
    choices: [
      { label: "Buy the table", cash: -35000, approval: -1, demand: 5, result: "You sit with last year's winner, an airport." },
      { label: "Refuse the award", approval: 4, demand: -2, result: "You are named runner-up. Runners-up must buy two tables." },
      { label: "Accept, then burn the trophy", cash: -5000, approval: -3, grid: 1, result: "It produces a surprising amount of power. The magazine prints the figure." },
    ],
  },
  {
    title: "Local 88",
    scope: "Business",
    body: "Your eleven employees want to join Local 88. They have already ordered ten jackets. The man who does the fence says he needs to think about it.",
    choices: [
      { label: "Recognize the union", cash: -40000, approval: 7, result: "The contract is signed. The fence man buys his own jacket, in a different blue." },
      { label: "Offer a snack wall", cash: -10000, approval: -2, result: "They vote yes with their mouths full." },
      { label: "Contract out their jobs", cash: 30000, approval: -9, result: "The contractor sends eleven people. You recognize all of them, and the jackets." },
    ],
  },

  // Dry Fork only. New events go at the end because saved games store event indexes.
  {
    title: "The Rainmaker",
    scope: "Local",
    counties: [1],
    body: "A rainmaker named Harlan Stitt says your exhaust is scaring off the clouds. He wants you switched off for one afternoon while he works. He has a cannon.",
    choices: [
      { label: "Switch off for the afternoon", cash: -25000, approval: 6, result: "It rains for eleven minutes. Stitt bills the county by the drop." },
      { label: "Put him on your payroll", cash: -12000, approval: 1, result: "It rains on the next county, which sends you a thank-you card." },
      { label: "Stay on", approval: -4, result: "It does not rain. Stitt has your name painted on the cannon." },
    ],
  },
  {
    title: "The Remainder",
    scope: "Federal",
    counties: [1],
    body: "Washington has divided the river among four states, 40 percent each. Your cooling permit comes out of the remainder. A clerk has asked you to describe the remainder.",
    choices: [
      { label: "Install waterless coolers", cash: -55000, approval: 6, result: "You no longer need the river. All four states claim your share of it." },
      { label: "Lease a farmer's water rights", cash: -20000, approval: -3, demand: 3, result: "The rights date from 1884 and include a mule. The mule is not transferable." },
      { label: "Report a surplus", cash: 30000, approval: -7, result: "You are paid for the surplus. Nevada sends a truck to collect it." },
    ],
  },
  {
    title: "The Last Green Lawn",
    scope: "Business",
    counties: [1],
    body: "Your front lawn is the only green grass in the county. The water office has opened an inquiry. The lawn is plastic, and families now drive out on Sundays to sit on it.",
    choices: [
      { label: "Open it to the public", cash: -14000, approval: 5, result: "A couple is married on it. The bouquet is real and has to be guarded." },
      { label: "Put it in the sales brochure", approval: -5, demand: 3, result: "Clients admire the lawn. The water office files the brochure as evidence." },
      { label: "Sell it by the square yard", cash: 25000, approval: -3, result: "Every porch in {town} has a square. The dogs have questions." },
    ],
  },

  // Ironwood only.
  {
    title: "Ordinance 114",
    scope: "Local",
    counties: [2],
    body: "The council has banned humming, blinking and large rectangles. The ordinance does not name anyone. The map attached to it shows your building, in red.",
    choices: [
      { label: "Sue the council", cash: -40000, approval: -4, grid: 4, result: "You win. The settlement includes a new feeder and no eye contact." },
      { label: "Add a decorative gable", cash: -25000, approval: 4, result: "You are no longer a rectangle. The council schedules a vote on gables." },
      { label: "Request a hearing", approval: -2, result: "Your hearing is set for March 2009. You are asked to arrive early." },
    ],
  },
  {
    title: "The Night Shift",
    scope: "Business",
    counties: [2],
    body: "The steelworks closed in 1983, but its night shift never stopped meeting. This week it met at your building. It brought lunch and has concerns about your bolts.",
    choices: [
      { label: "Hire the shift", cash: -50000, approval: 8, grid: 1, result: "Every bolt is replaced. Nothing in the building rattles now, including the manager." },
      { label: "Give them the break room", cash: -8000, approval: 3, result: "They run the break room around the clock. Coffee output has tripled." },
      { label: "Lock the gate", approval: -6, result: "They have a key from 1961. It fits." },
    ],
  },
  {
    title: "Historic Slag",
    scope: "Federal",
    counties: [2],
    body: "The Park Service has declared the slag heap in your parking lot a national landmark. You may not move it, paint it or improve it. A ranger has been assigned.",
    choices: [
      { label: "Pay for guided tours", cash: -18000, approval: 5, result: "The tour lasts nine minutes. The ranger asks for silence during six of them." },
      { label: "Claim the heritage grant", cash: 35000, approval: -5, result: "The grant buys a velvet rope. The men who made the slag must stand behind it." },
      { label: "Run new cables around it", cash: -45000, approval: -1, grid: 4, result: "The cables make a respectful curve. The ranger adds them to the map." },
    ],
  },
];

export const clients: { name: string; company: string; pitch: string; twist: string }[] = [
  {
    name: "Bram Oosterlund",
    company: "Second Sunrise",
    pitch: "We will cure death by the third quarter. I need your best racks and a doctor who is comfortable with silence.",
    twist: "Bram caught a cold, took it personally, and moved the budget into soup.",
  },
  {
    name: "Philippa Stroud-Nakamura",
    company: "Kindly",
    pitch: "Our model has read every apology ever written. Give me ten thousand GPUs and it will mean one.",
    twist: "The model apologized to its investors in detail. Philippa has been advised not to pay anyone.",
  },
  {
    name: "Cassius Wembley III",
    company: "Wembley Thought",
    pitch: "Grandfather owned the railways. Father owned the air. I should like to own the part where people decide things.",
    twist: "Cassius asked the model to decide things. It decided against your contract and then against Cassius.",
  },
  {
    name: "Juno Pakulski",
    company: "Tiny God",
    pitch: "I dropped out of high school, then out of the company I dropped out for. I can sign today if my mom drives me.",
    twist: "Juno has dropped out of Tiny God. The new chief executive is Juno's mom, and she reads contracts.",
  },
  {
    name: "Leopold Achterberg",
    company: "Bunker Intelligence",
    pitch: "My AI will probably end civilization, so I must build it first. Is your parking validated?",
    twist: "Leopold entered his New Zealand bunker to test the door. The door passed. Invoices do not fit under it.",
  },
  {
    name: "Marguerite Dell'Orso",
    company: "Pasture",
    pitch: "We translate cattle. So far they have one complaint, and it is long. I need capacity through calving season.",
    twist: "The herd finished its complaint. It was about data centers. Marguerite has taken the herd's side.",
  },
  {
    name: "Desmond Fairweather-Pugh",
    company: "Ultimate Assistant",
    pitch: "I have not made a decision since March. The assistant loves your facility and tells me I am excited.",
    twist: "The assistant found a cheaper data center, a cheaper office and a cheaper Desmond.",
  },
  {
    name: "Ingrid Vasquez-Thorne",
    company: "Moon Lease",
    pitch: "The moon is vacant and nobody has called the owner. We need your building until ours lands.",
    twist: "The rocket landed on time in the wrong ocean. Ingrid calls it a coastal campus and owes you for March.",
  },
];
