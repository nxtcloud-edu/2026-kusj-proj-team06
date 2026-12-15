/* Shared constants, canvas and per-run state used by every other file. */
var $ = function (id) { return document.getElementById(id); };
var cv = $('c'), ctx = cv.getContext('2d'), wrap = $('wrap');
var VW = 960, VH = 540, HY = 110, CAMH = 3.3, CAMD = 40, FOC = 4240, CX = VW / 2;
var LANE_W = 2, FONT = '"Galmuri11","Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
var LANE_COL = ['#3b82f6', '#f59e0b', '#a855f7'];
var FORK = 18, DMAX = 1.6;   // a short Y: how long before an O/X door the road splits, and how far the two branches spread
if (document.fonts && document.fonts.load) { document.fonts.load('700 20px Galmuri11'); document.fonts.load('400 16px Galmuri11'); }
var S = Core.newGame(), visX = 0, shake = 0, flash = { c: '', t: -9 }, stepAcc = 0, doneAt = 0, toastTimer = 0;
var wantSlow = false, injury = null, camW = 0, rt = 0, brainTick = 0, refillT = -9;
