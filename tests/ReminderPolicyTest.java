package ru.neopozdai.test;
public final class ReminderPolicyTest {
 public static void main(String[] args){long end=1700000000000L;
 if(!ReminderPolicy.eligible(end,end+20000,true))throw new AssertionError("delayed overdue discarded");
 if(ReminderPolicy.eligible(end,end+20000,false))throw new AssertionError("old ordinary reminder accepted");
 if(ReminderPolicy.eligible(end,end+3600000,true))throw new AssertionError("expired reminder accepted");
 if(!ReminderPolicy.eligible(end,end-1000,true))throw new AssertionError("future reminder discarded");
 System.out.println("Native reminder grace policy passed");}
}