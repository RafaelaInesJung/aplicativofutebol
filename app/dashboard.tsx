import { useState, useEffect } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView, ActivityIndicator, Alert, Platform, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Colors } from '../constants/Colors';
import { supabase } from '../lib/supabase';
import { ResponsiveContainer } from '../components/ResponsiveContainer';
import { AppHeader } from '../components/AppHeader';
import { useTheme } from '../context/ThemeContext';

type Group = {
    id: string;
    name: string;
    code: string;
};

type Notification = {
    id: string;
    title: string;
    message: string;
    created_at: string;
    read: boolean;
};

export default function DashboardScreen() {
    const [loading, setLoading] = useState(true);
    const [groups, setGroups] = useState<Group[]>([]);

    const [notifications, setNotifications] = useState<Notification[]>([]);

    // Fetch Data
    const fetchData = async () => {
        setLoading(true);
        try {
            // 1. Get User
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                router.replace('/');
                return;
            }

            // 2. Get Notifications
            const { data: notifData } = await supabase
                .from('notifications')
                .select('*')
                .eq('user_id', user.id)
                .eq('read', false)
                .order('created_at', { ascending: false });

            if (notifData) setNotifications(notifData as Notification[]);

            // 3. Get Groups (via group_members)
            const { data: membersData, error: membersError } = await supabase
                .from('group_members')
                .select(`
                    group_id,
                    groups (
                        id,
                        name,
                        code
                    )
                `)
                .eq('user_id', user.id);

            if (membersError) throw membersError;

            // Format data nicely
            const formattedGroups = membersData.map((item: any) => item.groups) as Group[];
            setGroups(formattedGroups);

        } catch (error: any) {
            console.error('Dashboard Error:', error);
            // Handle Auth Errors (Invalid Refresh Token, etc)
            if (error?.message?.includes('Refresh Token') || error?.message?.includes('Not Found') || error?.code === 'PGRST301') {
                // Force logout and redirect
                await supabase.auth.signOut();
                router.replace('/');
                return;
            }
            Alert.alert('Erro', 'Não foi possível carregar seus dados.');
        } finally {
            setLoading(false);
        }
    };

    const markNotificationAsRead = async (id: string) => {
        try {
            const { error } = await supabase
                .from('notifications')
                .update({ read: true })
                .eq('id', id);
            if (error) throw error;
            setNotifications(prev => prev.filter(n => n.id !== id));
        } catch (error) {
            console.error('Error marking as read:', error);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleLogout = async () => {
        await supabase.auth.signOut();
        router.replace('/');
    };

    const isWeb = Platform.OS === 'web';
    const { colors, theme } = useTheme();
    const { width } = useWindowDimensions();

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={{ flex: 1 }}>
                <AppHeader
                    showLogout={true}
                />

                <ResponsiveContainer>
                    <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={Platform.OS === 'web'}>
                        <View style={styles.content}>

                            {/* Hero / Quick Actions */}
                            <View style={styles.heroSection}>
                                <Text style={[
                                    styles.heroTitle,
                                    {
                                        color: colors.text,
                                        fontSize: width < 380 ? 24 : 28
                                    }
                                ]}>
                                    O que vamos jogar hoje?
                                </Text>
                                <View style={styles.actionGrid}>
                                    <Pressable
                                        style={[styles.actionCard, { backgroundColor: Colors.brand.gold }]}
                                        onPress={() => router.push('/team/create')}
                                    >
                                        <View style={styles.actionIconCircle}>
                                            <Text style={styles.actionIcon}>🏆</Text>
                                        </View>
                                        <View>
                                            <Text style={[styles.actionCardTitle, { color: '#000' }]}>CRIAR TIME</Text>
                                            <Text style={[styles.actionCardSubtitle, { color: '#333' }]}>Lidere sua liga</Text>
                                        </View>
                                    </Pressable>

                                    <Pressable
                                        style={[styles.actionCard, { backgroundColor: '#4b0082' }]} // Deep purple
                                        onPress={() => router.push('/team/join')}
                                    >
                                        <View style={styles.actionIconCircleSecondary}>
                                            <Text style={styles.actionIcon}>🎫</Text>
                                        </View>
                                        <View>
                                            <Text style={[styles.actionCardTitle, { color: '#fff' }]}>ENTRAR EM TIME</Text>
                                            <Text style={[styles.actionCardSubtitle, { color: 'rgba(255,255,255,0.7)' }]}>Use um código</Text>
                                        </View>
                                    </Pressable>
                                </View>
                            </View>

                            {/* Notifications Section */}
                            {notifications.length > 0 && (
                                <View style={styles.notifSection}>
                                    <View style={styles.sectionHeader}>
                                        <Text style={[styles.sectionTitle, { color: colors.text }]}>AVISOS IMPORTANTES</Text>
                                        <View style={[styles.sectionDivider, { backgroundColor: '#ef4444' }]} />
                                    </View>
                                    <View style={styles.notifList}>
                                        {notifications.map(notif => (
                                            <Pressable
                                                key={notif.id}
                                                style={styles.notifCard}
                                                onPress={() => markNotificationAsRead(notif.id)}
                                            >
                                                <View style={styles.notifHeader}>
                                                    <Text style={styles.notifTitle}>⚠️ {notif.title}</Text>
                                                    <Text style={styles.notifTime}>
                                                        {new Date(notif.created_at).toLocaleDateString('pt-BR')}
                                                    </Text>
                                                </View>
                                                <Text style={styles.notifMessage}>{notif.message}</Text>
                                                <Text style={styles.notifDismiss}>Toque para dispensar</Text>
                                            </Pressable>
                                        ))}
                                    </View>
                                </View>
                            )}

                            {/* Groups List */}
                            <View style={styles.sectionHeader}>
                                <Text style={[styles.sectionTitle, { color: colors.text }]}>SEUS TIMES</Text>
                                <View style={styles.sectionDivider} />
                            </View>

                            {loading ? (
                                <ActivityIndicator size="large" color={Colors.brand.gold} style={{ marginTop: 20 }} />
                            ) : groups.length === 0 ? (
                                <View style={[styles.emptyState, { borderColor: theme === 'dark' ? 'rgba(255,215,0,0.3)' : '#ccc' }]}>
                                    <Text style={styles.emptyIcon}>⚽</Text>
                                    <Text style={[styles.emptyStateText, { color: colors.text }]}>Nenhum time por aqui...</Text>
                                    <Text style={[styles.emptyStateSubtext, { color: colors.subText }]}>Que tal criar o seu primeiro time agora?</Text>
                                </View>
                            ) : (
                                <View style={isWeb ? styles.gridContainer : styles.listContainer}>
                                    {groups.map(group => (
                                        <Pressable
                                            key={group.id}
                                            style={[styles.groupCard, isWeb && styles.groupCardWeb]}
                                            onPress={() => router.push(`/team/${group.id}`)}
                                        >
                                            <View style={styles.cardContent}>
                                                <View style={styles.groupIcon}>
                                                    <Text style={styles.groupIconText}>{group.name.substring(0, 2).toUpperCase()}</Text>
                                                </View>
                                                <View style={styles.groupInfo}>
                                                    <Text style={styles.groupName} numberOfLines={1}>{group.name}</Text>
                                                    <View style={styles.codeContainer}>
                                                        <Text style={styles.groupCode}>{group.code}</Text>
                                                    </View>
                                                </View>
                                                <View style={styles.cardArrow}>
                                                    <Text style={styles.arrowText}>→</Text>
                                                </View>
                                            </View>
                                        </Pressable>
                                    ))}
                                </View>
                            )}
                        </View>
                    </ScrollView>
                </ResponsiveContainer>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        paddingBottom: 40,
    },
    content: {
        padding: Platform.OS === 'web' ? 40 : 20,
        paddingTop: 32,
        maxWidth: 1400, // Increased from 1600 (wait, it was already 1600, let's make it more consistent)
        width: '100%',
        alignSelf: 'center',
    },
    // Hero Section
    heroSection: {
        marginBottom: 40,
    },
    heroTitle: {
        fontSize: 28,
        fontWeight: '900',
        marginBottom: 24,
        letterSpacing: -0.5,
    },
    actionGrid: {
        flexDirection: 'row',
        gap: 16,
    },
    actionCard: {
        flex: 1,
        borderRadius: 24,
        padding: 20,
        justifyContent: 'space-between',
        height: 180,
        borderWidth: 1.5,
        borderColor: 'rgba(255,255,255,0.1)',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.25,
        shadowRadius: 15,
        elevation: 8,
    },
    actionIconCircle: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: 'rgba(255,255,255,0.9)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    actionIconCircleSecondary: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: 'rgba(255,255,255,0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
    },
    actionIcon: {
        fontSize: 20,
    },
    actionCardTitle: {
        fontSize: 16,
        fontWeight: '900',
        marginBottom: 4,
        letterSpacing: 0.5,
    },
    actionCardSubtitle: {
        fontSize: 12,
        fontWeight: '600',
    },
    // Section Header
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 24,
        gap: 16,
        marginTop: 8,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: '900',
        letterSpacing: 2,
    },
    sectionDivider: {
        flex: 1,
        height: 1,
        backgroundColor: '#ccc',
        opacity: 0.1,
    },
    // Empty State
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 48,
        borderRadius: 32,
        borderWidth: 2,
        borderStyle: 'dashed',
        borderColor: 'rgba(255,215,0,0.2)',
    },
    emptyIcon: {
        fontSize: 48,
        marginBottom: 16,
        opacity: 0.3,
    },
    emptyStateText: {
        fontWeight: '900',
        fontSize: 18,
        marginBottom: 8,
        letterSpacing: -0.5,
    },
    emptyStateSubtext: {
        fontSize: 14,
        textAlign: 'center',
        opacity: 0.6,
    },
    // Group Cards
    listContainer: {
        gap: 16,
    },
    gridContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 20,
    },
    groupCard: {
        backgroundColor: Colors.brand.purple,
        borderRadius: 24,
        borderWidth: 1.5,
        borderColor: 'rgba(255,215,0,0.1)',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.2,
        shadowRadius: 10,
        elevation: 6,
        overflow: 'hidden',
    },
    groupCardWeb: {
        minWidth: 320,
        flex: 1,
    },
    cardContent: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 20,
    },
    groupIcon: {
        width: 56,
        height: 56,
        borderRadius: 18,
        backgroundColor: '#fff',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    groupIconText: {
        color: Colors.brand.purple,
        fontWeight: '900',
        fontSize: 22,
    },
    groupInfo: {
        flex: 1,
    },
    groupName: {
        color: '#fff',
        fontWeight: '900',
        fontSize: 18,
        marginBottom: 6,
        letterSpacing: -0.2,
    },
    codeContainer: {
        backgroundColor: 'rgba(0,0,0,0.2)',
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    groupCode: {
        color: Colors.brand.gold,
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 2,
        fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    },
    cardArrow: {
        width: 36,
        height: 36,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.05)',
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 8,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    arrowText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    // Notifications
    notifSection: {
        marginBottom: 40,
    },
    notifList: {
        gap: 12,
    },
    notifCard: {
        backgroundColor: 'rgba(239, 68, 68, 0.08)',
        borderRadius: 20,
        padding: 20,
        borderWidth: 1.5,
        borderColor: 'rgba(239, 68, 68, 0.25)',
        shadowColor: '#ef4444',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
    },
    notifHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    notifTitle: {
        color: '#ef4444',
        fontWeight: '900',
        fontSize: 13,
        letterSpacing: 0.5,
    },
    notifTime: {
        color: '#64748b',
        fontSize: 10,
        fontWeight: 'bold',
    },
    notifMessage: {
        color: '#fff',
        fontSize: 14,
        lineHeight: 20,
        fontWeight: '500',
        opacity: 0.9,
    },
    notifDismiss: {
        color: '#64748b',
        fontSize: 11,
        fontWeight: 'bold',
        fontStyle: 'italic',
        textAlign: 'right',
        marginTop: 12,
    },
});
