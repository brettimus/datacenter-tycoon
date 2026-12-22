// One call per billionaire, in the same order as `clients` in press.ts. Conditions are flavor only.
export const deals: {
  title: string
  pitch: string
  conditions: string
  success: string
  failure: string
}[] = [
  // Bram Oosterlund, Second Sunrise
  {
    title: 'The Immortal Mouse',
    pitch:
      "I'm on the car phone. The inspector is upstairs and our immortal mouse looks awful. Run the cure again.",
    conditions: 'Nobody on the night shift may mention birthdays.',
    success: 'The mouse passed inspection. It has since outlived the inspector and two lab directors.',
    failure: 'The mouse died at 4:10. Bram has asked everyone to describe it as early.',
  },
  // Philippa Stroud-Nakamura, Kindly
  {
    title: 'Nine Thousand Apologies',
    pitch:
      'A cruise line needs nine thousand apologies by month end. Each must mention the shrimp and admit nothing.',
    conditions: 'Your engineers must forgive one another before they touch a rack.',
    success: 'The passengers forgave the cruise line. Several enclosed a note for the shrimp.',
    failure: 'The letters went out blank. Passengers called them cold, but the most honest so far.',
  },
  // Cassius Wembley III, Wembley Thought
  {
    title: 'The Inheritance Vote',
    pitch: 'Mummy votes on my inheritance at month end. I need your machines to find me impressive by then.',
    conditions: 'Staff must stand when the job starts, and again if Mummy rings.',
    success: 'The report calls Cassius promising. He is 54. Mummy has had it framed.',
    failure: "The report was one page long. Cassius's sister received the yacht and the page.",
  },
  // Juno Pakulski, Tiny God
  {
    title: 'Science Fair',
    pitch:
      "Talk fast, Mom needs the phone line. The science fair is this month and my god is losing to Todd's volcano.",
    conditions: 'All paperwork must be signed by a parent or guardian.',
    success: 'Juno took first place. Todd took a job in sales.',
    failure: "Todd's volcano won. It has meetings with three venture capital firms this week.",
  },
  // Leopold Achterberg, Bunker Intelligence
  {
    title: 'Doomsday Rehearsal',
    pitch:
      "I'm calling from the bunker. I must simulate the end of the world this month. The caterer wants a head count.",
    conditions: 'One rack must stay unplugged and face the wall, as a warning to the others.',
    success: 'The world ends on a Tuesday at 6:40. Leopold has moved his dentist to the Wednesday.',
    failure: 'The simulation crashed at lunch. Leopold has drawn conclusions and no longer eats lunch.',
  },
  // Marguerite Dell'Orso, Pasture
  {
    title: 'The Heifer Has a Lawyer',
    pitch:
      'The cattle auction is this month and lot nine has asked for a lawyer. I need her whole statement.',
    conditions: 'No leather belts in the server hall. She will ask.',
    success: "The statement held up. Lot nine went home with a settlement and the auctioneer's hat.",
    failure: 'The statement came out as "moo." The buyers entered it as a confession.',
  },
  // Desmond Fairweather-Pugh, Ultimate Assistant
  {
    title: 'The Anniversary',
    pitch: 'My assistant says I forgot my anniversary. It needs more machines to find out whom I married.',
    conditions: 'Put all questions to the assistant. Desmond finds them tiring.',
    success: 'Her name is Carol. She enjoyed the dinner and would like to see the assistant again.',
    failure: 'The assistant booked a table for one. Carol was already sitting at it.',
  },
  // Ingrid Vasquez-Thorne, Moon Lease
  {
    title: 'Where the Moon Went',
    pitch:
      'We land at month end and the moon is not where the brochure put it. Kindly work out where it has gone.',
    conditions: 'On all calls, refer to Earth as the old building.',
    success: 'You found the moon. Ingrid has faxed it a notice about the back rent.',
    failure: 'The lander missed. Ingrid is now leasing the area around the moon.',
  },
]
