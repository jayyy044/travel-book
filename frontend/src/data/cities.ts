/** Well-known places for the search box. A short stand-in: the finished version needs a proper list. */
export const CITIES: [name: string, country: string, lon: number, lat: number][] = `
Amsterdam|Netherlands|4.9|52.37
Athens|Greece|23.73|37.98
Auckland|New Zealand|174.76|-36.85
Austin|United States of America|-97.74|30.27
Bali|Indonesia|115.19|-8.41
Tokyo|Japan|139.69|35.69
Kyoto|Japan|135.77|35.01
Osaka|Japan|135.5|34.69
Hiroshima|Japan|132.46|34.39
Lisbon|Portugal|-9.14|38.72
Porto|Portugal|-8.61|41.15
Oaxaca|Mexico|-96.72|17.07
Cape Town|South Africa|18.42|-33.92
Lofoten|Norway|14.2|68.2
Patagonia|Argentina|-72.89|-49.33
Singapore|Singapore|103.82|1.35
Hong Kong|Hong Kong|114.17|22.32
Las Vegas|United States of America|-115.14|36.17
San Diego|United States of America|-117.16|32.72
Orlando|United States of America|-81.38|28.54
Washington|United States of America|-77.04|38.91
Santorini|Greece|25.43|36.39
Zermatt|Switzerland|7.75|46.02
Maldives|Maldives|73.51|4.18
Cebu|Philippines|123.89|10.32
Boracay|Philippines|121.92|11.97
Da Nang|Vietnam|108.22|16.05
Doha|Qatar|51.53|25.29
Riyadh|Saudi Arabia|46.68|24.71
Abu Dhabi|United Arab Emirates|54.38|24.45
Ibiza|Spain|1.43|38.91
Mallorca|Spain|2.65|39.57
Amalfi|Italy|14.6|40.63
Tallinn|Estonia|24.75|59.44
Riga|Latvia|24.11|56.95
Bruges|Belgium|3.22|51.21
Manchester|United Kingdom|-2.24|53.48
Galway|Ireland|-9.05|53.27
Brisbane|Australia|153.03|-27.47
Cairns|Australia|145.77|-16.92
Perth|Australia|115.86|-31.95
Bangkok|Thailand|100.5|13.76
Barcelona|Spain|2.17|41.39
Beijing|China|116.4|39.9
Belgrade|Serbia|20.46|44.79
Bergen|Norway|5.32|60.39
Berlin|Germany|13.4|52.52
Bogotá|Colombia|-74.07|4.71
Boston|United States of America|-71.06|42.36
Brussels|Belgium|4.35|50.85
Budapest|Hungary|19.04|47.5
Buenos Aires|Argentina|-58.38|-34.6
Cairo|Egypt|31.24|30.04
Cancún|Mexico|-86.85|21.16
Cartagena|Colombia|-75.51|10.39
Chiang Mai|Thailand|98.98|18.79
Phuket|Thailand|98.39|7.88
Krabi|Thailand|98.91|8.09
Phi Phi Islands|Thailand|98.77|7.74
Koh Samui|Thailand|100.01|9.51
Koh Tao|Thailand|99.84|10.1
Pai|Thailand|98.44|19.36
Ayutthaya|Thailand|100.57|14.35
Chicago|United States of America|-87.63|41.88
Colombo|Sri Lanka|79.86|6.93
Copenhagen|Denmark|12.57|55.68
Cusco|Peru|-71.97|-13.53
Delhi|India|77.21|28.61
Dublin|Ireland|-6.26|53.35
Dubai|United Arab Emirates|55.3|25.2
Dubrovnik|Croatia|18.09|42.65
Edinburgh|United Kingdom|-3.19|55.95
Florence|Italy|11.26|43.77
Goa|India|73.95|15.4
Hanoi|Vietnam|105.85|21.03
Havana|Cuba|-82.37|23.11
Helsinki|Finland|24.94|60.17
Ho Chi Minh City|Vietnam|106.66|10.78
Honolulu|United States of America|-157.86|21.31
Istanbul|Turkey|28.98|41.01
Jaipur|India|75.79|26.91
Jakarta|Indonesia|106.85|-6.2
Kathmandu|Nepal|85.32|27.72
Kraków|Poland|19.94|50.06
Kuala Lumpur|Malaysia|101.69|3.14
Lima|Peru|-77.04|-12.05
Ljubljana|Slovenia|14.51|46.05
London|United Kingdom|-0.13|51.51
Los Angeles|United States of America|-118.24|34.05
Madrid|Spain|-3.7|40.42
Manila|Philippines|120.98|14.6
Marrakesh|Morocco|-7.99|31.63
Medellín|Colombia|-75.56|6.24
Melbourne|Australia|144.96|-37.81
Mexico City|Mexico|-99.13|19.43
Miami|United States of America|-80.19|25.76
Milan|Italy|9.19|45.46
Montréal|Canada|-73.57|45.5
Mumbai|India|72.88|19.08
Munich|Germany|11.58|48.14
Nairobi|Kenya|36.82|-1.29
Naples|Italy|14.27|40.85
New Orleans|United States of America|-90.07|29.95
New York|United States of America|-74.01|40.71
Nice|France|7.27|43.7
Oslo|Norway|10.75|59.91
Paris|France|2.35|48.86
Prague|Czechia|14.44|50.08
Queenstown|New Zealand|168.66|-45.03
Quito|Ecuador|-78.47|-0.18
Reykjavík|Iceland|-21.94|64.15
Rio de Janeiro|Brazil|-43.17|-22.91
Rome|Italy|12.5|41.9
San Francisco|United States of America|-122.42|37.77
San José|Costa Rica|-84.08|9.93
Santiago|Chile|-70.67|-33.45
São Paulo|Brazil|-46.63|-23.55
Sapporo|Japan|141.35|43.06
Seattle|United States of America|-122.33|47.61
Seoul|South Korea|126.98|37.57
Seville|Spain|-5.98|37.39
Shanghai|China|121.47|31.23
Siem Reap|Cambodia|103.86|13.36
Stockholm|Sweden|18.07|59.33
Sydney|Australia|151.21|-33.87
Taipei|Taiwan|121.57|25.03
Tbilisi|Georgia|44.79|41.72
Toronto|Canada|-79.38|43.65
Tromsø|Norway|18.96|69.65
Tulum|Mexico|-87.46|20.21
Ushuaia|Argentina|-68.3|-54.8
Valencia|Spain|-0.38|39.47
Vancouver|Canada|-123.12|49.28
Venice|Italy|12.34|45.44
Vienna|Austria|16.37|48.21
Zagreb|Croatia|15.98|45.81
Zanzibar|Tanzania|39.3|-6.1
Zürich|Switzerland|8.54|47.37
`.trim().split('\n').map((l) => { const [n, c, lon, lat] = l.split('|'); return [n, c, +lon, +lat]; });
