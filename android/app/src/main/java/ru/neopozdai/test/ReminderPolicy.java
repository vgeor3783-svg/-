package ru.neopozdai.test;
final class ReminderPolicy {
 static boolean eligible(long at,long now,boolean overdue){return at<=now+8L*86400000&&(at>now||(overdue&&now-at<3600000));}
}