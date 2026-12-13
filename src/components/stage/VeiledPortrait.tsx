/** Anonymous portrait. No initials or information from the private cast. */
export function VeiledPortrait(){
  return <svg className="veiled-face" viewBox="0 0 80 88" aria-hidden="true">
    <path fill="#10141d" d="M4 88V72L16 58 19 30 27 14 40 5 53 14 61 30 64 58 76 72V88Z"/>
    <path fill="#4d4650" d="M4 88V73L18 54 19 31 28 13 40 5 33 17 26 35 24 52 30 65 18 77 16 88Z"/>
    <path fill="#323341" d="m40 5 13 9 8 16 3 24 12 19v15H61L49 65l6-13-2-23Z"/>
    <path fill="#06070b" d="M23 44 29 30 40 19 51 30 57 44 51 56 40 66 29 56Z"/>
    <path fill="#262531" d="M27 47 40 51 53 47 49 57 40 65 31 57Z"/>
    <g stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" fill="none">
      <path d="M9 79 25 62 18 52 20 31 28 14 40 5 52 14 60 31 62 52 55 62 71 79"/>
      <path d="M19 51 28 30 40 18 52 30 61 51M17 60 40 74 63 60M24 69 40 79 56 69"/>
      <path opacity=".48" d="M28 37 40 23 52 37M22 44 33 59 40 64 47 59 58 44M12 81 19 74M68 81 61 74"/>
    </g>
    <path fill="currentColor" d="m40 7 3 7-3 5-3-5Zm0 62 5 5-5 10-5-10Z"/>
    <path className="veil-eyes" fill="#ffdeb0" d="m29 39 7 2-1 2-4-1Zm22 0-7 2 1 2 4-1Z"/>
  </svg>;
}
