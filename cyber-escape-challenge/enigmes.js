const ENIGMES = [
 {
  "cat": "Cryptographie",
  "t": "Le message intercepté",
  "q": "Retrouvez le mot de passe. La clé est le premier mot important du nom de notre événement (4 lettres).",
  "code": "U0laTVJMTUxGWQ==",
  "hint": "Base64, puis chiffre de Vigenère.",
  "rep": "1acc39fc98a9e60abe8ede18a802b2b691af78de2e8e906b93ef9afbd176652f"
 },
 {
  "cat": "Digital Forensics",
  "t": "La fausse photo",
  "q": "Le fichier photo.jpg ment. Répondez au format TYPE-SECRET (type réel du fichier, tiret, texte caché).",
  "code": "00000000  50 4B 03 04 14 00 00 00  |PK......|\n00000008  6E 6F 74 65 2E 74 78 74  |note.txt|\n00000010  4F 4D 42 52 45 34 32 00  |????????|",
  "hint": "Les octets 50 4B sont une signature connue. Convertissez la dernière ligne en ASCII.",
  "rep": "37caa03ddb82860b9c32b7fd15c60dad3ba52ada65bb454f51cfe02800add614"
 },
 {
  "cat": "Network Security",
  "t": "Le canal caché",
  "q": "Une machine exfiltre un secret par ses requêtes DNS. Quel est ce secret ?",
  "code": "12:00:04 DNS 10.0.0.8 -> 3.414e.x9-cdn.net\n12:00:01 DNS 10.0.0.5 -> www.univ.example\n12:00:05 DNS 10.0.0.8 -> 1.5452.x9-cdn.net\n12:00:06 DNS 10.0.0.9 -> 2.cafe.images.example\n12:00:09 DNS 10.0.0.8 -> 4.2d37.x9-cdn.net\n12:00:12 DNS 10.0.0.8 -> 2.4f4a.x9-cdn.net",
  "hint": "Isolez le domaine suspect, triez par numéro, décodez l'hexadécimal.",
  "rep": "e39f8e0fc8dc81ba7397716693ffb3165c8b51f81b4e8e6dc8d7672c21c65216"
 },
 {
  "cat": "Web Security",
  "t": "Le cookie trop confiant",
  "q": "Le serveur fait confiance à ce cookie. Saisissez le cookie modifié qui vous donne le rôle admin.",
  "code": "session=eyJ1c2VyIjoiaW52aXRlIiwicm9sZSI6InVzZXIifQ==",
  "hint": "Décodez, changez seulement la valeur du rôle, réencodez sans ajouter d'espaces.",
  "rep": "6f1ee818cbdff059c65a2d81545a39a7e289dc45ca1af75f5b807d7c6890ce89",
  "exact": true
 },
 {
  "cat": "Reverse Engineering",
  "t": "Le programme muet",
  "q": "Quelle saisie ce programme accepte-t-il ?",
  "code": "const t = [79, 53, 76, 91, 66, 83, 83];\nconst ok = s => s === t.map((n, i) =>\n  String.fromCharCode(n ^ (23 + i))\n).reverse().join('');",
  "hint": "Appliquez le XOR (^) à chaque nombre, puis inversez le résultat.",
  "rep": "30621ba00fd2136b3dbdf4541a0e4196fa8ef2b0198273d2cb52f1cd1d3cfec3"
 },
 {
  "cat": "Pwn",
  "t": "Le débordement final",
  "q": "Saisissez une entrée qui met la variable acces à 0x4F50454E. Mémoire contiguë, sans remplissage, machine little-endian.",
  "code": "struct {\n  char nom[12];\n  int  acces;   // 0\n} s;\ngets(s.nom);\nif (s.acces == 0x4F50454E) ouvrir();",
  "hint": "Remplissez 12 octets, puis écrivez les 4 octets de la valeur à l'envers.",
  "rep": null,
  "exact": true,
  "pwn": true
 }
];
